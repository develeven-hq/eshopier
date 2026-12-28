'use client';

import { LogOut } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/design-system/primitives';
import { useRouter } from '@/i18n/navigation';
import { authClient } from './auth-client';

export function SignOutButton() {
  const t = useTranslations('auth');
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);

  async function handleSignOut() {
    setIsPending(true);
    await authClient.signOut();
    router.push('/');
    router.refresh();
  }

  return (
    <Button
      variant="outline"
      size="sm"
      disabled={isPending}
      onClick={handleSignOut}
    >
      <LogOut className="h-3.5 w-3.5" />
      {t('signOut')}
    </Button>
  );
}
