import "./admin.css";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // The wrapper lets admin pages use the amber "race control" accent.
  return <div className="adminArea">{children}</div>;
}
