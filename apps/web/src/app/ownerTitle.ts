import { useEffect } from "react";

/** The public tab shows the owner's name; only VisitorApp calls this, not admin previews. */
export function useOwnerTitle(ownerName: string | undefined) {
  useEffect(() => {
    if (ownerName) document.title = ownerName;
  }, [ownerName]);
}
