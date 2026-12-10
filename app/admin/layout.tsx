import "./admin.css";
import AdminShell from "@/components/AdminShell";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The wrapper gives admin pages the amber "race control" accent; the shell
  // adds the admin sidebar on every page except the dashboard.
  return (
    <div className="adminArea">
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
