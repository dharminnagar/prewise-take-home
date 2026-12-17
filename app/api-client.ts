type ApiFailure = { error?: { message?: string; code?: string; details?: { fieldErrors?: Record<string, string[]> } } };

export async function callApi<T>(url: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch(url, {
    method,
    ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
    cache: "no-store",
  });
  if (!response.ok) {
    const problem: ApiFailure = await response.json().catch(() => ({}));
    throw new Error(
      Object.values(problem.error?.details?.fieldErrors ?? {}).flat().join(" ") ||
      problem.error?.message || "Could not reach Request Desk. Try again.",
      { cause: problem.error?.code },
    );
  }
  return response.json() as Promise<T>;
}
