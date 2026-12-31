import { UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { EDIT_PROFILE_PATH } from '../../app/navigation.ts';
import { describeMix } from '../../config/profileOptions.ts';
import { useProfile } from '../../db/profileStore.ts';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-end wrap-anywhere tabular-nums">{children}</dd>
    </div>
  );
}

/** `compact` keeps the name and the mix only. */
export function ProfileCard({ compact = false }: { compact?: boolean }) {
  const { status, profile } = useProfile();

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="flex items-center gap-2.5 font-semibold">
        <UserRound aria-hidden className="size-5 text-ink-muted" />
        بروفايلك
      </h2>
      {profile && (
        <dl className="mt-3 space-y-2 text-sm">
          <Row label="الاسم">
            <bdi>{profile.nickname}</bdi>
          </Row>
          <Row label="الميكس">
            <bdi dir="ltr">{describeMix(profile.goalMix)}</bdi>
          </Row>
          {!compact && (
            <>
              <Row label="أيام التمرين">{profile.daysPerWeek} في الأسبوع</Row>
              <Row label="ميزانية المكملات">
                {profile.monthlySuppBudget.toLocaleString('en-US')} {profile.currency === 'EGP' ? 'جنيه' : 'دولار'}
              </Row>
            </>
          )}
        </dl>
      )}
      {status === 'ready' && (
        <Link
          to={EDIT_PROFILE_PATH}
          className="mt-4 flex min-h-12 items-center justify-center rounded-xl border border-line px-4 font-semibold active:bg-surface-raised"
        >
          {profile ? 'عدّل بياناتك' : 'اعمل بروفايلك'}
        </Link>
      )}
      {status === 'unavailable' && (
        <p className="mt-2 leading-relaxed text-ink-muted">مش هينفع نحفظ بروفايلك طول ما التخزين ممنوع.</p>
      )}
    </section>
  );
}
