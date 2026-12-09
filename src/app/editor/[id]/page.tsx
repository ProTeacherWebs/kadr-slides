"use client";

import React from "react";
import { useParams } from "next/navigation";
import { EditorWorkspace } from "@/components/editor/EditorWorkspace";

export default function EditorPage() {
  const params = useParams<{ id: string }>();
  const deckId = params?.id ?? "";
  return <EditorWorkspace deckId={deckId} />;
}
