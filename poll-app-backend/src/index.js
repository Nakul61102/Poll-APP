const express = require("express");
const db = require("./db");
const cors = require("cors");
const { v4: uuid } = require("uuid");
const crypto = require("crypto");
const app = express();
const { createCanvas, loadImage } = require("canvas");
const path = require("path");
const QRCode = require("qrcode");

// Load environment variables
require("dotenv").config();

// Middleware to filter malformed URLs
app.use((req, res, next) => {
  if (req.url.includes("://") || req.url.includes("//")) {
    return res.status(400).json({ error: "Invalid URL" });
  }
  next();
});

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  })
);

app.use(express.json());

// Health check
app.get("/health", (req, res) => res.json({ ok: true }));

// Get poll by id
app.get("/polls/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const poll = await db("poll").where({ id }).first();
    if (!poll) {
      return res.status(404).json({ error: "Poll not found" });
    }

    const options = await db("poll_option")
      .where({ poll_id: id })
      .orderBy("ordinal", "asc");

    const isExpired = new Date() > new Date(poll.expires_at);

    res.json({
      id: poll.id,
      question: poll.question,
      expires_at: poll.expires_at,
      hide_results_until_vote: poll.hide_results_until_vote,
      total_votes_cache: poll.total_votes_cache,
      isExpired,
      insight: poll.insight,
      options,
    });
  } catch (error) {
    console.error("Error fetching poll:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create Poll
app.post("/polls", async (req, res) => {
  let { question, options, hideResultsUntilVote } = req.body;

  try {
    // Validate question
    if (!question || question.length > 120) {
      return res
        .status(400)
        .json({ error: "Question is required (max 120 chars)" });
    }

    // Quick-create: split question if options not provided
    if ((!options || options.length < 2) && question.includes("|")) {
      options = question
        .split("|")
        .map((opt) => opt.trim())
        .filter(Boolean);
      if (options.length < 2 || options.length > 4) {
        return res
          .status(400)
          .json({ error: "Quick-create requires 2–4 options" });
      }
    }

    if (!options || options.length < 2 || options.length > 4) {
      return res.status(400).json({ error: "Provide 2–4 options" });
    }

    const pollId = uuid();
    await db("poll").insert({
      id: pollId,
      question,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
      hide_results_until_vote: hideResultsUntilVote || false,
      total_votes_cache: 0,
      insight: null,
    });

    for (let i = 0; i < options.length; i++) {
      await db("poll_option").insert({
        id: uuid(),
        poll_id: pollId,
        text: options[i],
        ordinal: i,
        votes_cache: 0,
      });
    }

    // Generate QR code
    const shareURL = `${
      process.env.FRONTEND_URL
    }/p/${pollId}`;
    const qrCodeDataURL = await QRCode.toDataURL(shareURL);

    res.json({ pollId, shareURL, qrCodeDataURL });
  } catch (error) {
    console.error("Error creating poll:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Vote endpoint
app.post("/polls/:id/vote", async (req, res) => {
  const { id } = req.params;
  const { optionId, idempotencyKey } = req.body;

  try {
    // Check if poll exists and is not expired
    const poll = await db("poll").where({ id }).first();
    if (!poll) {
      return res.status(404).json({ error: "Poll not found" });
    }

    if (new Date() > new Date(poll.expires_at)) {
      return res.status(410).json({ error: "Poll has expired" });
    }

    const ip =
      req.headers["x-forwarded-for"]?.split(",")[0] || req.socket.remoteAddress;
    const ua = req.headers["user-agent"] || "";
    const lang = req.headers["accept-language"] || "";

    // Create fingerprint and hash
    const fingerprint = crypto
      .createHash("sha256")
      .update(ip + ua + lang)
      .digest("hex");

    const ipHash = crypto.createHash("sha256").update(ip).digest("hex");
    const finalIdempotencyKey = idempotencyKey || crypto.randomUUID();

    // Check for existing votes using multiple methods
    const existingVote = await db("vote")
      .where({ poll_id: id })
      .andWhere((builder) =>
        builder
          .where({ ip_hash: ipHash })
          .orWhere({ idempotency_key: finalIdempotencyKey })
          .orWhere({ fingerprint })
      )
      .first();

    if (existingVote) {
      return res.status(409).json({
        error: "already_voted",
        votedOptionId: existingVote.option_id,
      });
    }

    // Insert vote with transaction
    await db.transaction(async (trx) => {
      await trx("vote").insert({
        id: uuid(),
        poll_id: id,
        option_id: optionId,
        fingerprint,
        ip_hash: ipHash,
        idempotency_key: finalIdempotencyKey,
        
      });

      // Update cache counts
      await trx("poll_option")
        .where({ id: optionId })
        .increment("votes_cache", 1);

      await trx("poll").where({ id }).increment("total_votes_cache", 1);
    });

    // Generate insight if enough votes
    if (poll.total_votes_cache + 1 >= 20) {
      await generateAndStoreAIInsight(id);
    }

    // Broadcast update to all connected clients
    broadcastPollUpdate(id);

    res.json({ ok: true });
  } catch (error) {
    console.error("Error voting:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Generate insight function
async function generateInsight(pollId) {
  try {
    const poll = await db("poll").where({ id: pollId }).first();
    const options = await db("poll_option")
      .where({ poll_id: pollId })
      .orderBy("votes_cache", "desc");

    if (options.length < 2) return;

    const totalVotes = poll.total_votes_cache;
    const topOption = options[0];
    const secondOption = options[1];
    const topPercentage = Math.round(
      (topOption.votes_cache / totalVotes) * 100
    );
    const margin =
      topPercentage - Math.round((secondOption.votes_cache / totalVotes) * 100);

    let insight = "";

    if (margin > 20) {
      insight = `${topOption.text} leads decisively with ${topPercentage}% of votes.`;
    } else if (margin > 10) {
      insight = `${topOption.text} is ahead with ${topPercentage}% support.`;
    } else if (margin > 5) {
      insight = `${topOption.text} has a slight edge with ${topPercentage}% of votes.`;
    } else if (topOption.votes_cache === secondOption.votes_cache) {
      insight = `It's a tie between ${topOption.text} and ${secondOption.text} with ${topPercentage}% each.`;
    } else {
      insight = `${topOption.text} is leading with ${topPercentage}% in a close race.`;
    }

    await db("poll").where({ id: pollId }).update({ insight });
  } catch (error) {
    console.error("Error generating insight:", error);
  }
}

// SSE for real-time updates
const clients = {};

app.get("/polls/:id/stream", (req, res) => {
  const { id } = req.params;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader(
    "Access-Control-Allow-Origin",
    process.env.FRONTEND_URL || "http://localhost:5173"
  );

  res.write(": connected\n\n");

  if (!clients[id]) clients[id] = new Set();
  clients[id].add(res);

  req.on("close", () => {
    if (clients[id]) {
      clients[id].delete(res);
      if (clients[id].size === 0) delete clients[id];
    }
  });
});

function broadcastPollUpdate(pollId) {
  if (clients[pollId]) {
    clients[pollId].forEach((client) => {
      try {
        client.write(`data: ${JSON.stringify({ type: "update" })}\n\n`);
      } catch (error) {
        console.error("SSE send error:", error);
      }
    });
  }
}

// Shareable page with Open Graph and favicon
app.get("/p/:id/share", async (req, res) => {
  const { id } = req.params;
  try {
    const poll = await db("poll").where({ id }).first();
    if (!poll) return res.status(404).send("Poll not found");

    const frontendURL = process.env.FRONTEND_URL || "http://localhost:5173";
    const shareURL = `${frontendURL}/p/${id}`;
    const ogImage = `${frontendURL}/og-image/${id}`; // Make sure to generate an image or fallback

    res.send(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          
          <title>Poll: ${poll.question}</title>
          <link rel="icon" type="image/png" href="${frontendURL}/favicon.ico" />

          <!-- Open Graph tags for WhatsApp -->
          <meta property="og:title" content="Poll: ${poll.question}" />
          <meta property="og:description" content="Vote now on this poll: ${poll.question}" />
          <meta property="og:type" content="website" />
          <meta property="og:url" content="${shareURL}" />
          <meta property="og:image" content="${ogImage}" />
          <meta property="og:image:width" content="1200" />
          <meta property="og:image:height" content="630" />
          <meta property="og:site_name" content="Quick Poll" />

          <!-- Extra for WhatsApp & others -->
          <meta name="description" content="Vote now on this poll: ${poll.question}" />
          <meta property="og:locale" content="en_US" />
          
          <!-- Twitter Card for better preview -->
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="twitter:title" content="Poll: ${poll.question}" />
          <meta name="twitter:description" content="Vote now on this poll" />
          <meta name="twitter:image" content="${ogImage}" />
        </head>
        <body>
          <h1>${poll.question}</h1>
          <p>Redirecting to poll...</p>
          <script>window.location.href="${shareURL}"</script>
        </body>
      </html>
    `);
  } catch (error) {
    res.status(500).send("Internal server error");
  }
});


// QR Code endpoint
app.get("/polls/:id/qr", async (req, res) => {
  const { id } = req.params;
  try {
    const shareURL = `${
      process.env.FRONTEND_URL || "http://localhost:5173"
    }/p/${id}`;
    const qrBuffer = await QRCode.toBuffer(shareURL, {
      width: 300,
      margin: 2,
      color: {
        dark: "#1a73e8",
        light: "#ffffff",
      },
    });

    res.setHeader("Content-Type", "image/png");
    res.send(qrBuffer);
  } catch (error) {
    res.status(500).json({ error: "Failed to generate QR code" });
  }
});

app.get("/og-image/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const poll = await db("poll").where({ id }).first();
    if (!poll) return res.status(404).send("Poll not found");

    const width = 1200;
    const height = 630;
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext("2d");

    // Gradient background
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#4f46e5"); // purple
    gradient.addColorStop(1, "#1a73e8"); // blue
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Optional: load and draw logo
    try {
      const logo = await loadImage("path/to/logo.png"); // replace with your logo path
      ctx.drawImage(logo, 50, 50, 120, 120); // top-left corner
    } catch (err) {
      console.log("Logo not loaded, skipping");
    }

    // Text settings
    ctx.fillStyle = "#fff";
    ctx.font = "bold 60px Sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Wrap text
    const words = poll.question.split(" ");
    const lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i++) {
      const testLine = currentLine + " " + words[i];
      if (ctx.measureText(testLine).width < width - 200) currentLine = testLine;
      else {
        lines.push(currentLine);
        currentLine = words[i];
      }
    }
    lines.push(currentLine);

    // Draw shadow behind text for readability
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 3;
    ctx.shadowBlur = 5;

    // Draw lines
    const startY = height / 2 - ((lines.length - 1) * 70) / 2;
    lines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, startY + idx * 70);
    });

    // Send image
    res.setHeader("Content-Type", "image/png");
    canvas.createPNGStream().pipe(res);
  } catch (error) {
    console.error(error);
    res.status(500).send("Error generating image");
  }
});

// Static files and catch-all for React app
const frontendPath = path.join(__dirname, "../../polling-app-frontend/dist");
app.use(express.static(frontendPath));

// Catch-all route should be LAST
app.get("*", (req, res, next) => {
  // Skip API routes and static assets
  if (
    req.url.startsWith("/api/") ||
    req.url.startsWith("/polls/") ||
    req.url.startsWith("/og-image/") ||
    req.url.startsWith("/p/") ||
    req.url.startsWith("/health") ||
    req.url.includes(".")
  ) {
    return next();
  }
  res.sendFile(path.join(frontendPath, "index.html"));
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Something went wrong!" });
});

app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

const PORT = process.env.PORT;
app.listen(PORT, () =>
  console.log(`Server running at http://localhost:${PORT}`)
);
