import React, { useEffect, useState } from "react";
import { loadMobileStoreLinks, MobileStoreLinks } from "../../services/settingsApi";
import googlePlayBadge from "../../assets/store/google-play-badge.webp";

interface StoreButtonsProps {
  className?: string;
}

const DEFAULT_PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.reproutes.salesapp";

export const StoreButtons: React.FC<StoreButtonsProps> = ({ className = "" }) => {
  const [storeLinks, setStoreLinks] = useState<MobileStoreLinks>({
    playStoreUrl: DEFAULT_PLAY_STORE_URL,
  });

  useEffect(() => {
    void loadMobileStoreLinks()
      .then((links) => {
        if (links) {
          setStoreLinks({
            playStoreUrl: links.playStoreUrl || DEFAULT_PLAY_STORE_URL,
          });
        }
      })
      .catch(() => {
        // Fallback gracefully to default links
      });
  }, []);

  const handleDownload = () => {
    if (typeof window === "undefined") return;
    const destination = storeLinks.playStoreUrl || DEFAULT_PLAY_STORE_URL;
    if (destination) {
      window.open(destination, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className={`w-full my-1.5 flex flex-col items-center justify-center ${className}`}>
      <div className="flex items-center justify-center gap-2 mb-1.5">
        <span className="h-px w-6 bg-slate-300" />
        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
          Download Mobile App
        </span>
        <span className="h-px w-6 bg-slate-300" />
      </div>

      {/* Google Play Button only */}
      <button
        type="button"
        onClick={handleDownload}
        className="inline-flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer focus:outline-none"
        title="Get it on Google Play"
      >
        <img
          src={googlePlayBadge}
          alt="Get it on Google Play"
          className="h-8 sm:h-9 w-auto max-w-[170px] object-contain rounded drop-shadow"
        />
      </button>
    </div>
  );
};
