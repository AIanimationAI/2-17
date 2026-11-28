export const boothPortrait = "/art/profile-booth.webp";
export const playbackSpeeds = ["0.8", "1", "1.2"] as const;
export type PlaybackSpeed = typeof playbackSpeeds[number];

export interface ListenerProfile {
  name: string;
  photo: string;
  voice: "warm" | "low";
  rate: PlaybackSpeed;
  dim: boolean;
}

const storageKey = "217.listener-profile";
const defaults: ListenerProfile = { name:"", photo:"", voice:"warm", rate:"1", dim:true };

export function validRate(value: unknown): PlaybackSpeed {
  return playbackSpeeds.find(rate => rate === value) ?? "1";
}

export function listenerProfile(): ListenerProfile {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "{}") || {};
    return {
      name: typeof data.name === "string" ? data.name.slice(0, 48) : "",
      photo: typeof data.photo === "string" && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(data.photo) ? data.photo : "",
      voice: data.voice === "low" ? "low" : "warm",
      rate: validRate(data.rate ?? localStorage.getItem("217.playback-rate")),
      dim: typeof data.dim === "boolean" ? data.dim : localStorage.getItem("217.dim-player") !== "false",
    };
  } catch {
    return { ...defaults };
  }
}

export function saveProfile(changes: Partial<ListenerProfile>): boolean {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...listenerProfile(), ...changes }));
    return true;
  } catch {
    return false;
  }
}
