export type Profile = {
  id: string;
  name: string;
  age: number | null;
  location: string;
  avatar_url: string | null;
  whatsapp_unlock_price: number;
  audio_call_unlock_price: number;
  video_call_unlock_price: number;
  referral_code: string;
  premium_paid: boolean;
  created_at: string;
};

export type PublicProfile = Pick<
  Profile,
  | "id"
  | "name"
  | "age"
  | "location"
  | "avatar_url"
  | "whatsapp_unlock_price"
  | "audio_call_unlock_price"
  | "video_call_unlock_price"
>;

export type ProfilePreview = Pick<Profile, "id" | "name" | "age" | "location" | "avatar_url">;

export type Settings = { premium_fee: number; min_withdrawal: number; referral_percent: number };

export type WalletTransaction = {
  id: string;
  type:
    | "whatsapp_unlock"
    | "audio_call_unlock"
    | "video_call_unlock"
    | "referral"
    | "withdrawal"
    | "withdrawal_refund";
  amount: number;
  created_at: string;
};

export type Withdrawal = {
  id: string;
  user_id: string;
  amount: number;
  phone: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
};

export type Payment = {
  id: string;
  user_id: string;
  kind: "premium" | "whatsapp_unlock" | "audio_call_unlock" | "video_call_unlock";
  amount: number;
  phone: string;
  status: "pending" | "success" | "failed";
  created_at: string;
};

export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  created_at: string;
};
