import AdminRounds from "@/components/AdminRounds";
import AdminTabs from "@/components/AdminTabs";
import AdminGuard from "@/components/AdminGuard";

export default function AdminRoundsPage() {
  return (
    <AdminGuard>
      <>
        <div className="pageHeading">
          <div className="eyebrow">ADMIN / CHAMPIONSHIP</div>
          <h1>Rounds</h1>
          <p className="muted">Dates, venues, race lengths and entry limits. Pick a round to edit it.</p>
        </div>
        <AdminTabs />
        <AdminRounds />
      </>
    </AdminGuard>
  );
}
