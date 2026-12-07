import ProfileView from "@/components/Dashboard/ProfileView";
import { requireProfileRole } from "@/lib/profile-auth";

export default async function BuyerProfilePage() {
  const user = await requireProfileRole("buyer");
  return <ProfileView initialUser={user} />;
}
