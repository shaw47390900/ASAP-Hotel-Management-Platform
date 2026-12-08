"use client";

import { useEffect, useState } from "react";
import { buildEmailDraft } from "@/lib/leads/draft";
import { SALES_STATUS_META } from "@/lib/leads/meta";
import { loadProgress, saveProgress, type LeadSalesProgress } from "@/lib/leads/salesProgress";
import type { EventLead, NearbyLeadsResult, SalesStatus } from "@/lib/leads/types";

const STATUSES: SalesStatus[] = [
  "new",
  "draft_ready",
  "sent",
  "replied",
  "won",
  "closed",
  "nurture",
];

interface Props {
  lead: EventLead;
  data: NearbyLeadsResult;
  onChange?: () => void;
}

export function LeadSalesPanel({ lead, data, onChange }: Props) {
  const [progress, setProgress] = useState<LeadSalesProgress | null>(null);
  const [copied, setCopied] = useState<"subject" | "body" | null>(null);

  useEffect(() => {
    setProgress(loadProgress(data.propertyId, lead.id));
    setCopied(null);
  }, [data.propertyId, lead.id]);

  if (!progress) {
    return <p className="muted">Loading Sales progress…</p>;
  }

  function update(patch: Partial<LeadSalesProgress>) {
    const next = saveProgress(data.propertyId, lead.id, patch);
    setProgress(next);
    onChange?.();
  }

  function generateDraft() {
    if (!progress) return;
    const draft = buildEmailDraft(
      {
        name: data.propertyName,
        address: data.hotel.address,
        city: data.hotel.city,
        state: data.hotel.state,
        zip: data.hotel.zip,
        phone: data.hotel.phone,
        website: data.hotel.website,
      },
      lead,
    );
    update({
      draftSubject: draft.subject,
      draftBody: draft.body,
      status: progress.status === "new" ? "draft_ready" : progress.status,
    });
  }

  async function copyText(kind: "subject" | "body", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }

  function markSent() {
    update({
      status: "sent",
      lastSentAt: new Date().toISOString(),
    });
  }

  const mailto = lead.publicEmail
    ? `mailto:${encodeURIComponent(lead.publicEmail)}?subject=${encodeURIComponent(
        progress.draftSubject || "",
      )}&body=${encodeURIComponent(progress.draftBody || "")}`
    : null;

  return (
    <div className="sales-panel">
      <h4 className="sales-panel-title">Sales progress</h4>
      <p className="muted sales-panel-note">
        Phase 1: draft here, send from your own email, then mark status. Progress is saved in this
        browser only.
      </p>

      <div className="sales-grid">
        <div className="field">
          <label htmlFor={`sales-status-${lead.id}`}>Status</label>
          <select
            id={`sales-status-${lead.id}`}
            value={progress.status}
            onChange={(e) => update({ status: e.target.value as SalesStatus })}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {SALES_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`sales-followup-${lead.id}`}>Follow-up date</label>
          <input
            id={`sales-followup-${lead.id}`}
            type="date"
            value={progress.followUpDate}
            onChange={(e) => update({ followUpDate: e.target.value })}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor={`sales-notes-${lead.id}`}>Notes</label>
        <textarea
          id={`sales-notes-${lead.id}`}
          rows={2}
          value={progress.notes}
          onChange={(e) => update({ notes: e.target.value })}
          placeholder="Call notes, contact name, etc."
        />
      </div>

      <div className="sales-actions">
        <button type="button" className="btn" onClick={generateDraft}>
          {progress.draftBody ? "Refresh draft" : "Generate draft"}
        </button>
        <button
          type="button"
          className="btn"
          onClick={markSent}
          disabled={!progress.draftBody && !progress.draftSubject}
        >
          Mark sent
        </button>
        <button type="button" className="btn" onClick={() => update({ status: "replied" })}>
          Log reply
        </button>
        {mailto ? (
          <a className="btn" href={mailto}>
            Open in email app
            <span className="sr-only"> (opens your mail program)</span>
          </a>
        ) : null}
      </div>

      {progress.lastSentAt ? (
        <p className="muted">Last marked sent: {new Date(progress.lastSentAt).toLocaleString()}</p>
      ) : null}

      <div className="field">
        <label htmlFor={`sales-subject-${lead.id}`}>Draft subject</label>
        <div className="sales-inline">
          <input
            id={`sales-subject-${lead.id}`}
            type="text"
            value={progress.draftSubject}
            onChange={(e) => update({ draftSubject: e.target.value })}
          />
          <button
            type="button"
            className="btn btn-small"
            onClick={() => copyText("subject", progress.draftSubject)}
            disabled={!progress.draftSubject}
          >
            {copied === "subject" ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      <div className="field">
        <label htmlFor={`sales-body-${lead.id}`}>Draft body</label>
        <textarea
          id={`sales-body-${lead.id}`}
          rows={10}
          value={progress.draftBody}
          onChange={(e) => update({ draftBody: e.target.value })}
        />
        <button
          type="button"
          className="btn btn-small"
          onClick={() => copyText("body", progress.draftBody)}
          disabled={!progress.draftBody}
        >
          {copied === "body" ? "Copied" : "Copy body"}
        </button>
      </div>
    </div>
  );
}
