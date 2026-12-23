import { NotFoundView } from "@/components/error-views";

export default function PlatformAdminNotFound() {
  return (
    <NotFoundView homeHref="/admin" homeLabel="Back to overview" extra={{ href: "/admin/organizers", label: "All organizers" }} />
  );
}
