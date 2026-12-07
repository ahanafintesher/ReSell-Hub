import ProfileView from "@/components/Dashboard/ProfileView";
import { requireProfileRole } from "@/lib/profile-auth";

export default async function AdminProfilePage() {
  const user = await requireProfileRole("admin");
  return <ProfileView initialUser={user} />;
}
