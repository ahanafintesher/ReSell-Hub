import ProfileView from "@/components/Dashboard/ProfileView";
import { requireProfileRole } from "@/lib/profile-auth";

export default async function SellerProfilePage() {
  const user = await requireProfileRole("seller");
  return <ProfileView initialUser={user} />;
}
