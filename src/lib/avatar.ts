import { supabase } from "./supabase";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export async function uploadProfilePhoto(photo: File, userId: string): Promise<string> {
  if (!photo.type.startsWith("image/")) throw new Error("Choose an image file");
  if (photo.size > MAX_PHOTO_BYTES) throw new Error("Photo must be smaller than 5 MB");
  const ext = (photo.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/avatar-${Date.now()}.${ext || "jpg"}`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, photo, { contentType: photo.type });
  if (error) throw new Error(error.message);
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
