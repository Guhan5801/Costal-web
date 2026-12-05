type Msg91Response = {
  type?: string;
  message?: string;
  error?: string;
};

export async function sendLoginCode(phone: string, code: string) {
  const authKey = process.env.MSG91_AUTH_KEY;
  const templateId = process.env.MSG91_TEMPLATE_ID;
  const senderId = process.env.MSG91_SENDER_ID;
  if (!authKey || !templateId || !senderId) {
    throw new Error("MSG91_AUTH_KEY, MSG91_TEMPLATE_ID, and MSG91_SENDER_ID must be configured.");
  }

  const variable = process.env.MSG91_OTP_VARIABLE ?? "OTP";
  if (!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(variable)) {
    throw new Error("MSG91_OTP_VARIABLE must be a valid template variable name.");
  }

  const response = await fetch("https://control.msg91.com/api/v5/flow/", {
    method: "POST",
    headers: {
      authkey: authKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      template_id: templateId,
      sender: senderId,
      short_url: "0",
      mobiles: phone.slice(1),
      [variable]: code,
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  const result = await response.json().catch(() => null) as Msg91Response | null;
  if (!response.ok || result?.type?.toLowerCase() === "error") {
    throw new Error(`MSG91 did not accept the OTP message (HTTP ${response.status}).`);
  }
}
