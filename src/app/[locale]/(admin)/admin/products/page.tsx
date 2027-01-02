import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ProductManager } from '@/design-system/admin';
import { routing } from '@/i18n/routing';
import { listAdminProducts, listCategories } from '@/modules/catalog';

export default async function AdminProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);
  const activeLocale = locale as 'en' | 'bn';

  const [tAdmin, products, categories] = await Promise.all([
    getTranslations('admin'),
    listAdminProducts(),
    listCategories(activeLocale),
  ]);

  return (
    <div className="space-y-8">
      <header className="border-b border-hairline pb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          {tAdmin('productsTitle')}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tAdmin('productsSubtitle')}
        </p>
      </header>

      <ProductManager
        products={products}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        locale={activeLocale}
      />
    </div>
  );
}
