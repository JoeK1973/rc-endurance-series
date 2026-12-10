import AdminRegistrations from "@/components/AdminRegistrations";
import AdminTabs from "@/components/AdminTabs";

export default function AdminRegistrationsPage() {
  return (
    <>
      <div className="pageHeading">
        <div className="eyebrow">ADMINISTRATION / OPERATIONS</div>
        <h1>Manage Registrations</h1>
        <p className="muted">Manage team intentions to enter championship rounds and review entry numbers by racing class.</p>
      </div>
      <AdminTabs />
      <AdminRegistrations />
    </>
  );
}
