// assetMap.js
// Pure dictionary mapping. Single source of truth for all map markers.

export const ANIMAL_ASSETS = {
  // Exotics & Illegal Pets
  "monkey": { type: "emoji", content: "🐒" },
  "snake": { type: "emoji", content: "🐍" },
  "iguana": { type: "emoji", content: "🦎" },
  "turtle": { type: "emoji", content: "🐢" },
  "rooster": { type: "emoji", content: "🐓" },
  "farm animal": { type: "emoji", content: "🐐" },
  "ferret": { type: "emoji", content: "🦦" }, // Using otter as the closest visual stand-in

  // Swarms
  "bee": { type: "emoji", content: "🐝" },
  "wasp": { type: "emoji", content: "🐝" },

  // Urban Wildlife & Roadkill
  "raccoon": { type: "emoji", content: "🦝" },
  "coyote": { type: "emoji", content: "🐺" },
  "duck": { type: "emoji", content: "🦆" },
  "bird": { type: "emoji", content: "🐦" },
  "deer": { type: "emoji", content: "🦌" },
  "opossum": { type: "emoji", content: "🐀" },
  "possum": { type: "emoji", content: "🐀" },
  "squirrel": { type: "emoji", content: "🐿️" },

  // The Catch-All Fallback for unknown descriptors
  "default": { type: "emoji", content: "🐾" }
};

/**
 * Helper function to match a raw 311 string to an asset.
 * It converts the API string to lowercase and checks if it includes any of our keys.
 */
export function getAssetForAnimal(descriptor) {
  if (!descriptor) return ANIMAL_ASSETS["default"];
  
  const lowerDesc = descriptor.toLowerCase();
  
  for (const [key, asset] of Object.entries(ANIMAL_ASSETS)) {
    if (lowerDesc.includes(key)) {
      return asset;
    }
  }
  
  return ANIMAL_ASSETS["default"];
}