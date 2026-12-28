/**
 * Envoi d'e-mails 100 % Serverless (0 €/mois via Resend Free Tier : 3 000 emails/mois).
 * Si RESEND_API_KEY n'est pas configuré, l'application continue proprement avec les notifications internes.
 */
interface AuditEmailPayload {
  recipients: string[];
  auditorName: string;
  shopName: string;
  brandName: string;
  formatLabel: string;
  theoreticalFull: number;
  physicalFull: number;
  fullDiscrepancy: number;
  theoreticalEmpty: number;
  physicalEmpty: number;
  emptyDiscrepancy: number;
  notes?: string | null;
}

export async function sendAuditNotificationEmail(payload: AuditEmailPayload): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || payload.recipients.length === 0) {
    return false;
  }

  const from = process.env.EMAIL_FROM || "GazManager Pro <onboarding@resend.dev>";
  const subject = `[GazManager Pro] Nouvel audit physique — ${payload.shopName} (${payload.brandName} ${payload.formatLabel})`;

  const html = `
    <div style="font-family: Arial, sans-serif; color: #0f172a; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1d4ed8; margin-bottom: 8px;">Nouvel Audit Physique Enregistré</h2>
      <p style="font-size: 14px; color: #475569;">
        Réalisé par <strong>${payload.auditorName}</strong> pour la boutique <strong>${payload.shopName}</strong>.
      </p>
      <table style="width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px;">
        <thead>
          <tr style="background: #f1f5f9;">
            <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: left;">Indicateur</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">Théorique</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">Physique</th>
            <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">Écart</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="padding: 8px; border: 1px solid #cbd5e1;">Bouteilles Pleines (${payload.brandName} ${payload.formatLabel})</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">${payload.theoreticalFull}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">${payload.physicalFull}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: ${payload.fullDiscrepancy === 0 ? "#059669" : "#dc2626"};">
              ${payload.fullDiscrepancy > 0 ? `+${payload.fullDiscrepancy}` : payload.fullDiscrepancy}
            </td>
          </tr>
          <tr>
            <td style="padding: 8px; border: 1px solid #cbd5e1;">Bouteilles Vides</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">${payload.theoreticalEmpty}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center;">${payload.physicalEmpty}</td>
            <td style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-weight: bold; color: ${payload.emptyDiscrepancy === 0 ? "#059669" : "#dc2626"};">
              ${payload.emptyDiscrepancy > 0 ? `+${payload.emptyDiscrepancy}` : payload.emptyDiscrepancy}
            </td>
          </tr>
        </tbody>
      </table>
      ${payload.notes ? `<p style="margin-top: 14px; font-size: 13px;"><strong>Observations :</strong> ${payload.notes}</p>` : ""}
      <p style="margin-top: 20px; font-size: 12px; color: #94a3b8;">GazManager Pro — Notification automatique</p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: payload.recipients,
        subject,
        html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("Resend email error:", err);
    return false;
  }
}
