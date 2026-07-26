"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useExplorerStore } from "../store/explorer-store";

const DEFAULT_NAME = "Untitled request";

export function SaveRequestDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const collections = useExplorerStore((s) => s.collections);
  const saveRequest = useExplorerStore((s) => s.saveRequest);
  const updateSavedRequest = useExplorerStore((s) => s.updateSavedRequest);
  const activeSavedRequestId = useExplorerStore((s) => s.activeSavedRequestId);
  const draft = useExplorerStore((s) => s.draft);
  const markBaseline = useExplorerStore((s) => s.markBaseline);
  const savedRequests = useExplorerStore((s) => s.savedRequests);

  const existing = savedRequests.find((r) => r.id === activeSavedRequestId);

  const [name, setName] = useState("");
  const [collectionId, setCollectionId] = useState("");

  useEffect(() => {
    if (open) {
      setName(existing?.name ?? DEFAULT_NAME);
      setCollectionId(existing?.collectionId ?? collections[0]?.id ?? "");
    } else {
      setName("");
      setCollectionId("");
    }
  }, [open, existing?.name, existing?.collectionId, collections]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {existing ? "Update saved request" : "Save request"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="save-name">Name</Label>
            <Input
              id="save-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Collection</Label>
            <Select
              value={collectionId}
              onValueChange={(value) => {
                if (value) setCollectionId(value);
              }}
              items={collections.map((c) => ({
                value: c.id,
                label: c.name,
              }))}
            >
              <SelectTrigger className="w-full border-b-border">
                <SelectValue placeholder="Select collection" />
              </SelectTrigger>
              <SelectContent>
                {collections.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              if (!name.trim() || !collectionId) {
                toast.error("Name and collection are required");
                return;
              }
              if (existing) {
                updateSavedRequest(existing.id, {
                  name: name.trim(),
                  collectionId,
                  draft,
                });
                markBaseline();
                toast.success("Request updated");
              } else {
                saveRequest(name.trim(), collectionId);
                toast.success("Request saved");
              }
              onOpenChange(false);
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
