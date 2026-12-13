import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getAuthenticatedUserId, getServerCore } from '@/lib/server-core';

export const dynamic = 'force-dynamic';

export default async function HistoryPage() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    redirect('/login');
  }

  const history = getServerCore().getCommitmentHistory(userId, 14);

  return (
    <main className="app-wrap">
      <header className="dash-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="logo-box">ت</div>
          <div>
            <h1 style={{ margin: 0, fontSize: 18 }}>السجل التاريخي للالتزام</h1>
            <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              آخر 14 يوماً بتوقيت مكة المكرمة
            </div>
          </div>
        </div>
        <Link href="/" className="btn btn-soft">
          ← العودة للوحة الرئيسية
        </Link>
      </header>

      <section className="card">
        <div className="item-list">
          {history.days.map((day) => (
            <div className="item-row" key={day.date}>
              <div style={{ fontWeight: 700 }}>{day.date}</div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="chip green">الصلاة: {day.prayersCompleted} / 5</span>
                <span className="chip amber">الوجبات: {day.mealsCompleted} / 3</span>
                <span className="chip blue">التمارين: {day.exercisesCompleted}</span>
                <span className="chip">المخصصة: {day.customCompleted}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
