import {
  getProductBySlug,
  listCatalogProducts,
  type CatalogProductCard,
} from '@/modules/catalog';
import { listUserOrders } from '@/modules/orders';
import { formatMoney, type CurrencyCode } from '@/shared';
import {
  extractNaturalLanguageFilters,
  mergeReciprocalRankFusion,
  scoreTokenSimilarity,
  tokenizeForSearch,
  type ExtractedSearchFilters,
} from '../domain/search-ranking';
import { generateGroundedCompletion } from '../infrastructure/ai-gateway';
import {
  logSearchQuery,
  queryAdminSearchIntelligence,
  type AdminSearchIntelligence,
} from '../infrastructure/ai-repository';
import {
  adminEnrichOutputSchema,
  adminEnrichRequestSchema,
  type AdminEnrichOutput,
} from '../schemas';

export interface HybridSearchResult {
  readonly query: string;
  readonly extractedFilters: ExtractedSearchFilters;
  readonly products: readonly CatalogProductCard[];
  readonly totalMatches: number;
}

export async function runHybridSearch(input: {
  readonly query: string;
  readonly locale: 'en' | 'bn';
  readonly currency: CurrencyCode;
}): Promise<HybridSearchResult> {
  const extractedFilters = extractNaturalLanguageFilters(input.query);
  const allProducts = await listCatalogProducts({
    locale: input.locale,
    currency: input.currency,
    type: extractedFilters.productType,
    sort: 'featured',
  });

  const effectiveCurrency = extractedFilters.currencyHint ?? input.currency;
  const maxPriceMinor =
    extractedFilters.maxPriceMinor !== null &&
    effectiveCurrency === input.currency
      ? extractedFilters.maxPriceMinor
      : null;

  const filtered = allProducts.filter((prod) => {
    if (maxPriceMinor !== null && prod.price.amountMinor > maxPriceMinor) {
      return false;
    }
    return true;
  });

  const queryTokens = tokenizeForSearch(
    extractedFilters.cleanedQuery || input.query,
  );

  const lexicalIds = filtered
    .filter((p) => {
      const text = `${p.title} ${p.subtitle} ${p.brand} ${p.defaultSku} ${p.categoryName}`.toLowerCase();
      return (
        queryTokens.length === 0 ||
        queryTokens.some((tok) => text.includes(tok))
      );
    })
    .map((p) => p.id);

  const semanticScored = filtered
    .map((p) => ({
      id: p.id,
      score: scoreTokenSimilarity(
        queryTokens,
        `${p.title} ${p.subtitle} ${p.brand} ${p.categoryName} ${p.type}`,
      ),
    }))
    .filter((entry) => entry.score > 0 || extractedFilters.productType !== 'ALL' || maxPriceMinor !== null)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.id);

  const fusedIds = mergeReciprocalRankFusion(lexicalIds, semanticScored);
  const byId = new Map(filtered.map((p) => [p.id, p]));
  const rankedProducts = fusedIds
    .map((id) => byId.get(id))
    .filter((p): p is CatalogProductCard => p !== undefined);

  if (process.env.DATABASE_URL) {
    try {
      await logSearchQuery({
        query: input.query,
        locale: input.locale,
        resultCount: rankedProducts.length,
        extractedFilters: { ...extractedFilters },
      });
    } catch {
      // Never break search UX if analytics logging fails.
    }
  }

  return {
    query: input.query,
    extractedFilters,
    products: rankedProducts,
    totalMatches: rankedProducts.length,
  };
}

export async function getProductRecommendations(input: {
  readonly productSlug: string;
  readonly locale: 'en' | 'bn';
  readonly currency: CurrencyCode;
}): Promise<CatalogProductCard[]> {
  const all = await listCatalogProducts({
    locale: input.locale,
    currency: input.currency,
    type: 'ALL',
    sort: 'featured',
  });
  const current = all.find((p) => p.slug === input.productSlug);
  const others = all.filter((p) => p.slug !== input.productSlug);
  if (!current) return others.slice(0, 4);

  // Pair complementary goods: prioritize opposite product type + shared/adjacent category.
  const scored = others.map((candidate) => ({
    candidate,
    score:
      (candidate.type !== current.type ? 2 : 0) +
      (candidate.categorySlug === current.categorySlug ? 1.5 : 0) +
      (candidate.featured ? 1 : 0),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((entry) => entry.candidate);
}

export async function answerProductQuestion(input: {
  readonly productSlug: string;
  readonly question: string;
  readonly locale: 'en' | 'bn';
}): Promise<{
  readonly answer: string;
  readonly groundedInSpecs: boolean;
  readonly reviewHighlights: {
    readonly pros: readonly string[];
    readonly cons: readonly string[];
  };
}> {
  const product = await getProductBySlug(input.productSlug, input.locale, 'USD');
  if (!product) {
    return {
      answer:
        input.locale === 'bn'
          ? 'দুঃখিত, এই পণ্যটি খুঁজে পাওয়া যায়নি।'
          : 'Sorry, this product could not be found.',
      groundedInSpecs: false,
      reviewHighlights: { pros: [], cons: [] },
    };
  }

  const specLines = Object.entries(product.specs).map(
    ([key, value]) => `${key}: ${value}`,
  );
  const qTokens = tokenizeForSearch(input.question);
  const matchedSpecs = specLines.filter((line) =>
    qTokens.some((tok) => line.toLowerCase().includes(tok)),
  );

  const aiReply = await generateGroundedCompletion({
    system:
      'Answer concisely using ONLY the provided product specifications and description. If a detail is missing, explicitly state it is not listed. Never invent prices or warranties.',
    prompt: `Product: ${product.title}\nDescription: ${product.description}\nSpecs:\n${specLines.join('\n')}\nQuestion: ${input.question}`,
  });

  const fallbackAnswer =
    matchedSpecs.length > 0
      ? input.locale === 'bn'
        ? `ভেরিফায়েড স্পেসিফিকেশন অনুযায়ী: ${matchedSpecs.join(' · ')}`
        : `From the verified specs: ${matchedSpecs.join(' · ')}`
      : input.locale === 'bn'
        ? `${product.title}-এর স্পেসিফিকেশন: ${specLines.slice(0, 3).join(' · ')}`
        : `${product.title} verified specs include: ${specLines.slice(0, 3).join(' · ')}.`;

  const pros = product.reviews.slice(0, 3).map((r) => r.title);
  return {
    answer: aiReply ?? fallbackAnswer,
    groundedInSpecs: true,
    reviewHighlights: {
      pros,
      cons: [],
    },
  };
}

export async function runShoppingConcierge(input: {
  readonly message: string;
  readonly locale: 'en' | 'bn';
  readonly currency: CurrencyCode;
  readonly userId: string | null;
}): Promise<{
  readonly reply: string;
  readonly matchedProducts: readonly CatalogProductCard[];
  readonly citedOrderNumber: string | null;
}> {
  const lower = input.message.toLowerCase();
  const wantsOrderStatus =
    lower.includes('order') ||
    lower.includes('track') ||
    lower.includes('অর্ডার') ||
    lower.includes('esh-');

  if (wantsOrderStatus && input.userId) {
    const orders = await listUserOrders(input.userId);
    const latest = orders[0];
    if (latest) {
      return {
        reply:
          input.locale === 'bn'
            ? `আপনার সর্বশেষ অর্ডার ${latest.orderNumber} বর্তমানে "${latest.status}" অবস্থায় আছে (${formatMoney({ amountMinor: latest.totalMinor, currency: latest.currencyCode }, 'bn')})। বিস্তারিত দেখতে /track/${latest.orderNumber} ভিজিট করুন।`
            : `Your latest order ${latest.orderNumber} is currently "${latest.status}" (${formatMoney({ amountMinor: latest.totalMinor, currency: latest.currencyCode }, 'en')}). View live courier events at /track/${latest.orderNumber}.`,
        matchedProducts: [],
        citedOrderNumber: latest.orderNumber,
      };
    }
  }

  const searchResult = await runHybridSearch({
    query: input.message,
    locale: input.locale,
    currency: input.currency,
  });
  const top = searchResult.products.slice(0, 3);

  const catalogContext = top
    .map(
      (p) =>
        `${p.title} (${p.type}, ${p.defaultSku}) — ${formatMoney(p.price, input.locale)}: ${p.subtitle}`,
    )
    .join('\n');

  const aiReply =
    top.length > 0
      ? await generateGroundedCompletion({
          system:
            'You are eShopier Shopping Concierge. Respond in the user language (en or bn). Only recommend products listed in the context with exact prices and SKUs.',
          prompt: `Locale: ${input.locale}\nUser message: ${input.message}\nVerified catalog matches:\n${catalogContext}`,
        })
      : null;

  const fallbackReply =
    top.length > 0
      ? input.locale === 'bn'
        ? `আপনার চাহিদার সাথে মিলেছে এমন ${top.length}টি পণ্য নিচে দিলাম: ${top.map((p) => `${p.title} (${formatMoney(p.price, 'bn')})`).join(', ')}।`
        : `I found ${top.length} matching item${top.length === 1 ? '' : 's'} in the live catalog: ${top.map((p) => `${p.title} (${formatMoney(p.price, 'en')})`).join(', ')}.`
      : input.locale === 'bn'
        ? 'সরাসরি কোনো মিল পাওয়া যায়নি—কিবোর্ড, অডিও, ল্যাম্প বা ডিজিটাল UI কিট লিখে আবার চেষ্টা করুন।'
        : 'No exact matches found for that query. Try asking for keyboards, studio monitors, lamps, or digital UI kits.';

  return {
    reply: aiReply ?? fallbackReply,
    matchedProducts: top,
    citedOrderNumber: null,
  };
}

export async function enrichProductDraft(rawInput: {
  readonly rawTitle: string;
  readonly rawNotes: string;
  readonly productType: 'PHYSICAL' | 'DIGITAL';
}): Promise<AdminEnrichOutput> {
  const parsed = adminEnrichRequestSchema.parse(rawInput);
  const tokens = tokenizeForSearch(`${parsed.rawTitle} ${parsed.rawNotes}`).slice(0, 6);

  const deterministic: AdminEnrichOutput = {
    en: {
      title: parsed.rawTitle,
      subtitle: parsed.rawNotes.slice(0, 96),
      description: `${parsed.rawTitle} — ${parsed.rawNotes}`,
      seoTitle: `${parsed.rawTitle} — eShopier`,
      seoDescription: parsed.rawNotes.slice(0, 155),
      tags: Array.from(new Set([parsed.productType.toLowerCase(), ...tokens])),
    },
    bn: {
      title: parsed.rawTitle,
      subtitle: `${parsed.productType === 'DIGITAL' ? 'ইনস্ট্যান্ট ডিজিটাল অ্যাসেট' : 'প্রিসিশন ইন্ডাস্ট্রিয়াল হার্ডওয়্যার'} — ${parsed.rawNotes.slice(0, 60)}`,
      description: `${parsed.rawTitle}: ${parsed.rawNotes}`,
      seoTitle: `${parsed.rawTitle} — eShopier`,
      seoDescription: parsed.rawNotes.slice(0, 155),
      tags: Array.from(new Set([parsed.productType.toLowerCase(), ...tokens])),
    },
    suggestedSpecs:
      parsed.productType === 'DIGITAL'
        ? { Delivery: 'Instant Encrypted Download', License: 'Commercial Single Seat' }
        : { Build: 'Precision Finished Enclosure', Warranty: '12 Months Studio Warranty' },
    source: 'deterministic_fallback',
  };

  const aiJson = await generateGroundedCompletion({
    system:
      'Return strictly valid JSON matching {"en":{"title":"","subtitle":"","description":"","seoTitle":"","seoDescription":"","tags":[]},"bn":{"title":"","subtitle":"","description":"","seoTitle":"","seoDescription":"","tags":[]},"suggestedSpecs":{},"source":"ai_gateway"}. Concise industrial tone, zero fluff.',
    prompt: `Title: ${parsed.rawTitle}\nType: ${parsed.productType}\nNotes: ${parsed.rawNotes}`,
  });

  if (aiJson) {
    try {
      const cleaned = aiJson.replace(/^```json\s*|\s*```$/g, '').trim();
      const validated = adminEnrichOutputSchema.safeParse({
        ...(JSON.parse(cleaned) as Record<string, unknown>),
        source: 'ai_gateway',
      });
      if (validated.success) {
        return validated.data;
      }
    } catch {
      // Fall back to deterministic validated draft.
    }
  }

  return deterministic;
}

export async function getAdminSearchIntelligence(): Promise<AdminSearchIntelligence> {
  return queryAdminSearchIntelligence();
}
