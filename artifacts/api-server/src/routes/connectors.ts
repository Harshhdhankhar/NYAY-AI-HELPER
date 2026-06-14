import { Router, type IRouter } from "express";
import { GetConnectorStatusResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/connectors/status", async (req, res): Promise<void> => {
  const results = await Promise.allSettled([
    checkGroq(),
    checkIndianKanoon(),
    checkECourts(),
  ]);

  const [groqResult, kanoonResult, ecourtsResult] = results;

  const statuses = [
    groqResult.status === "fulfilled" ? groqResult.value : { name: "Groq", status: "offline" as const, latency: null, message: "Connection failed" },
    kanoonResult.status === "fulfilled" ? kanoonResult.value : { name: "Indian Kanoon", status: "offline" as const, latency: null, message: "Connection failed" },
    ecourtsResult.status === "fulfilled" ? ecourtsResult.value : { name: "eCourts", status: "offline" as const, latency: null, message: "Connection failed" },
  ];

  res.json(GetConnectorStatusResponse.parse(statuses));
});

async function checkGroq() {
  const start = Date.now();
  try {
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      return { name: "Groq", status: "offline" as const, latency: null, message: "API key not configured" };
    }

    const response = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5000),
    });

    const latency = Date.now() - start;

    if (response.ok) {
      return {
        name: "Groq",
        status: "online" as const,
        latency,
        message: `AI engine operational — ${latency}ms`,
      };
    }

    return {
      name: "Groq",
      status: "degraded" as const,
      latency,
      message: `API returned ${response.status}`,
    };
  } catch {
    return {
      name: "Groq",
      status: "offline" as const,
      latency: Date.now() - start,
      message: "Connection timeout",
    };
  }
}

async function checkIndianKanoon() {
  const start = Date.now();
  try {
    const response = await fetch("https://indiankanoon.org/", {
      signal: AbortSignal.timeout(5000),
    });
    const latency = Date.now() - start;

    if (response.ok) {
      return {
        name: "Indian Kanoon",
        status: "online" as const,
        latency,
        message: `Legal database reachable — ${latency}ms`,
      };
    }

    return {
      name: "Indian Kanoon",
      status: "degraded" as const,
      latency,
      message: `HTTP ${response.status}`,
    };
  } catch {
    return {
      name: "Indian Kanoon",
      status: "degraded" as const,
      latency: Date.now() - start,
      message: "Reachability check failed",
    };
  }
}

async function checkECourts() {
  const start = Date.now();
  try {
    const response = await fetch("https://ecourts.gov.in/ecourts_home/", {
      signal: AbortSignal.timeout(5000),
    });
    const latency = Date.now() - start;

    if (response.ok) {
      return {
        name: "eCourts",
        status: "online" as const,
        latency,
        message: `Court portal reachable — ${latency}ms`,
      };
    }

    return {
      name: "eCourts",
      status: "degraded" as const,
      latency,
      message: `HTTP ${response.status}`,
    };
  } catch {
    return {
      name: "eCourts",
      status: "degraded" as const,
      latency: Date.now() - start,
      message: "Portal unreachable",
    };
  }
}

export default router;
