import { TopNav } from "@/components/layout/TopNav";
import { CreateStudioClient } from "@/components/create/CreateStudioClient";

export default function CreatePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <CreateStudioClient />
    </div>
  );
}
