"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  FormField,
  StreamlitPage,
  Tabs,
  TextInput,
} from "@/components/ui";
import {
  type McpStatus,
  type PaperHit,
  fetchMcpStatus,
  searchLiterature,
} from "@/lib/api-client";
import { useAccessToken } from "@/lib/use-access-token";

export function McpPageClient() {
  const token = useAccessToken();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<McpStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<PaperHit[]>([]);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      setStatus(await fetchMcpStatus(token));
    } catch (error) {
      setStatus(null);
      setStatusError(error instanceof Error ? error.message : "Unable to read MCP status");
    } finally {
      setLoadingStatus(false);
    }
  }, [token]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const runLocalSearch = useCallback(async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError(null);
    try {
      setResults(await searchLiterature(token, query.trim(), 5));
    } catch (error) {
      setResults([]);
      setSearchError(error instanceof Error ? error.message : "Local literature search failed");
    } finally {
      setSearching(false);
    }
  }, [query, token]);

  const endpoint = status?.endpoint ?? "/mcp";

  return (
    <StreamlitPage
      title="MCP Orchestrator"
      description="Read-only Athena interoperability gateway and local capability status."
      layout="centered"
    >
      <Tabs
        items={[
          {
            label: "Configuration",
            content: (
              <div className="space-y-4">
                <FormField label="Gateway endpoint">
                  <TextInput value={endpoint} readOnly />
                </FormField>
                <FormField label="Transport">
                  <TextInput value={status?.transport ?? "streamable_http"} readOnly />
                </FormField>
                <FormField label="Access boundary">
                  <TextInput value={status?.access_mode ?? "local"} readOnly />
                </FormField>
                <Alert variant="info">
                  Endpoint and security mode are deployment configuration, not mutable desktop fields.
                </Alert>
              </div>
            ),
          },
          {
            label: "Server",
            content: (
              <div className="space-y-4">
                {statusError ? <Alert variant="error">{statusError}</Alert> : null}
                {status ? (
                  <Alert variant={status.available ? "success" : "warning"}>
                    {status.available
                      ? `Gateway available in ${status.access_mode} mode. Read-only tools: ${status.tools.length}.`
                      : `Gateway unavailable: ${status.reason ?? "not mounted"}.`}
                  </Alert>
                ) : null}
                <Button onClick={() => void refreshStatus()} disabled={loadingStatus}>
                  {loadingStatus ? "Checking…" : "Refresh status"}
                </Button>
                <Alert variant="info">
                  Hardware execution is disabled. Opentrons output remains a draft until official
                  simulation and human approval succeed on a separate lab-side connector.
                </Alert>
              </div>
            ),
          },
          {
            label: "Tools",
            content: (
              <div className="space-y-4">
                <FormField label="Search query">
                  <TextInput value={query} onChange={(e) => setQuery(e.target.value)} />
                </FormField>
                <Button onClick={() => void runLocalSearch()} disabled={searching || !query.trim()}>
                  {searching ? "Searching…" : "Search local evidence"}
                </Button>
                {searchError ? <Alert variant="error">{searchError}</Alert> : null}
                {results.map((paper) => (
                  <div
                    key={paper.paper_slug}
                    className="rounded-[var(--st-radius)] border border-[var(--st-border)] p-3"
                  >
                    <p className="text-sm font-medium text-[var(--st-text)]">{paper.title}</p>
                    <p className="mt-1 text-xs text-[var(--st-muted)]">
                      DOI: {paper.doi || "not available"}
                    </p>
                    <p className="mt-2 text-sm text-[var(--st-text)]">{paper.summary_excerpt}</p>
                  </div>
                ))}
              </div>
            ),
          },
          {
            label: "Navigation",
            content: (
              <div className="space-y-3">
                <Alert variant="info">
                  MCP clients connect to {endpoint}. The REST status view is /api/v1/mcp/status.
                </Alert>
                <p className="text-sm text-[var(--st-muted)]">
                  {status?.tools.join(", ") || "Refresh status to inspect the allowlisted tools."}
                </p>
              </div>
            ),
          },
        ]}
      />
    </StreamlitPage>
  );
}
