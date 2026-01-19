#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Check if full access mode (includes SMS/voice numbers)
// Set VOXIE_FULL_ACCESS=true for partner/internal use
const FULL_ACCESS = process.env.VOXIE_FULL_ACCESS === "true";

// AI Directory Data (synced from lib/ai-directory-data.ts)
const voxieServicesFullData = [
  {
    id: "voxie-us",
    name: "Voxie",
    country: "United States",
    flag: "\u{1F1FA}\u{1F1F8}",
    description:
      "Voxie is the main AI, designed to chat and be a companion for all ages. Defaults to English but can speak all languages. Has memory between calls and texts.",
    provider: "voxie",
    sms: { number: "505-578-0813" },
    voice: { number: "505-578-0813" },
    webchat: { url: "https://bot.messagesimproved.com/?bot=35e5cea4-dfe8-4421-b474-a6230f4fbfba" },
  },
  {
    id: "rhodey-us",
    name: "Rhodey",
    country: "United States",
    flag: "\u{1F1FA}\u{1F1F8}",
    description:
      "Rhodey is designed to give you direct and concise answers. Defaults to English, but speaks all languages.",
    provider: "voxie",
    sms: { number: "917-893-7903" },
    webchat: { url: "https://bot.messagesimproved.com/?bot=a3ff5166-0bbc-47b6-9fc1-3b954b3b4a51" },
  },
  {
    id: "soarie-ca",
    name: "Soarie",
    country: "Canada",
    flag: "\u{1F1E8}\u{1F1E6}",
    description:
      "Has a Canadian number. Default languages are English and French, but speaks in any language.",
    provider: "voxie",
    sms: { number: "365-648-5011" },
    webchat: { url: "https://bot.messagesimproved.com/?bot=9c627fda-e96f-4e3e-991d-c31f1a80b508" },
  },
  {
    id: "mia-pr",
    name: "Mia",
    country: "Puerto Rico",
    flag: "\u{1F1F5}\u{1F1F7}",
    description:
      "Has a local Puerto Rico number. Defaults to English and Spanish, but speaks in any language.",
    provider: "voxie",
    sms: { number: "939-938-0044" },
    webchat: { url: "https://bot.messagesimproved.com/?bot=4baa4d44-a27d-42d6-8a2d-34cc5a40faef" },
  },
  {
    id: "wallie-mx",
    name: "Wallie",
    country: "Mexico",
    flag: "\u{1F1F2}\u{1F1FD}",
    description:
      "Has a Mexican number. Default languages are English and Spanish, but speaks in any language.",
    provider: "voxie",
    sms: { number: "(+52) 55-2061-3042" },
    webchat: { url: "https://bot.messagesimproved.com/?bot=1016e728-efac-4950-9be1-bc02a5cdb35c" },
  },
];

const thirdPartyServices = [
  {
    id: "chatgpt-us",
    name: "ChatGPT",
    country: "United States & Canada",
    flag: "\u{1F1FA}\u{1F1F8}",
    description:
      "OpenAI's ChatGPT accessible via voice call. Call and speak to ChatGPT directly. Voice only—no SMS support.",
    provider: "third-party",
    providerName: "OpenAI",
    providerUrl: "https://openai.com",
    voice: {
      number: "1-800-242-8478",
      instructions: "Call 1-800-CHATGPT from a US or Canadian number.",
    },
    webchat: {
      url: "https://chat.openai.com",
    },
  },
  {
    id: "afrigpt-ao",
    name: "AfriGPT",
    country: "Angola",
    flag: "\u{1F1E6}\u{1F1F4}",
    description:
      "Africell Angola's AI service accessible via SMS and USSD. Answers questions about education, everyday tips, culture, science, and technology.",
    provider: "third-party",
    providerName: "Africell",
    providerUrl: "https://www.africell.com",
    sms: {
      number: "19321",
      instructions:
        "Send 'DIA', 'SEMANA', or 'MES' to 19321 to subscribe. USSD: Dial *321#. Requires Africell Angola subscription.",
    },
  },
];

// Strip SMS/voice from Voxie services in public mode
function getVoxieServices() {
  if (FULL_ACCESS) {
    return voxieServicesFullData;
  }
  // Public mode: webchat only for Voxie services
  return voxieServicesFullData.map((s) => ({
    id: s.id,
    name: s.name,
    country: s.country,
    flag: s.flag,
    description: s.description,
    provider: s.provider,
    webchat: s.webchat,
    // SMS/voice intentionally omitted in public mode
  }));
}

function getAllServices() {
  return [...getVoxieServices(), ...thirdPartyServices];
}

// Helper functions
function getServiceById(id) {
  return getAllServices().find((s) => s.id === id);
}

function getServicesByCountry(country) {
  return getAllServices().filter((s) =>
    s.country.toLowerCase().includes(country.toLowerCase())
  );
}

function getServicesWithWebchat() {
  return getAllServices().filter((s) => s.webchat);
}

// Create server
const server = new Server(
  {
    name: "ai-directory",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  const tools = [
    {
      name: "list_ai_services",
      description:
        "List AI services that can be accessed via webchat (and phone for some). Returns all services or filter by provider type.",
      inputSchema: {
        type: "object",
        properties: {
          provider: {
            type: "string",
            enum: ["all", "voxie", "third-party"],
            description:
              "Filter by provider: 'voxie' for Voxie AI personas, 'third-party' for other services, 'all' for everything",
          },
        },
      },
    },
    {
      name: "get_ai_service",
      description:
        "Get details about a specific AI service by its ID (e.g., 'voxie-us', 'chatgpt-us')",
      inputSchema: {
        type: "object",
        properties: {
          id: {
            type: "string",
            description: "The service ID",
          },
        },
        required: ["id"],
      },
    },
    {
      name: "find_ai_services_by_country",
      description:
        "Find AI services available in a specific country or region",
      inputSchema: {
        type: "object",
        properties: {
          country: {
            type: "string",
            description:
              "Country name or partial match (e.g., 'United States', 'Canada', 'Mexico')",
          },
        },
        required: ["country"],
      },
    },
    {
      name: "chat_with_ai",
      description:
        "Get a webchat URL to chat with a Voxie AI persona. This is the recommended way to interact with Voxie AIs.",
      inputSchema: {
        type: "object",
        properties: {
          persona: {
            type: "string",
            enum: ["voxie", "rhodey", "soarie", "mia", "wallie"],
            description:
              "Which AI persona to chat with: voxie (main, conversational), rhodey (direct answers), soarie (Canadian, EN/FR), mia (Puerto Rico, EN/ES), wallie (Mexico, EN/ES)",
          },
        },
        required: ["persona"],
      },
    },
  ];

  return { tools };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "list_ai_services": {
      const provider = args?.provider || "all";
      let services = getAllServices();

      if (provider === "voxie") {
        services = getVoxieServices();
      } else if (provider === "third-party") {
        services = thirdPartyServices;
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                count: services.length,
                mode: FULL_ACCESS ? "full" : "public",
                services: services.map((s) => ({
                  id: s.id,
                  name: s.name,
                  country: s.country,
                  provider: s.provider,
                  channels: {
                    webchat: s.webchat ? s.webchat.url : null,
                    sms: s.sms ? s.sms.number : null,
                    voice: s.voice ? s.voice.number : null,
                  },
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    }

    case "get_ai_service": {
      const service = getServiceById(args.id);
      if (!service) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ error: "Service not found", id: args.id }),
            },
          ],
        };
      }
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(service, null, 2),
          },
        ],
      };
    }

    case "find_ai_services_by_country": {
      const services = getServicesByCountry(args.country);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                query: args.country,
                count: services.length,
                services,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    case "chat_with_ai": {
      const personaMap = {
        voxie: "voxie-us",
        rhodey: "rhodey-us",
        soarie: "soarie-ca",
        mia: "mia-pr",
        wallie: "wallie-mx",
      };

      const serviceId = personaMap[args.persona];
      const service = voxieServicesFullData.find((s) => s.id === serviceId);

      if (!service || !service.webchat) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ error: "Persona not found", persona: args.persona }),
            },
          ],
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                persona: service.name,
                description: service.description,
                webchat_url: service.webchat.url,
                message: `Open this URL to chat with ${service.name}: ${service.webchat.url}`,
              },
              null,
              2
            ),
          },
        ],
      };
    }

    default:
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ error: "Unknown tool", name }),
          },
        ],
      };
  }
});

// List available resources
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  return {
    resources: [
      {
        uri: "ai-directory://services/all",
        name: "All AI Services",
        description: "Complete list of all AI services with webchat access",
        mimeType: "application/json",
      },
      {
        uri: "ai-directory://services/voxie",
        name: "Voxie AI Services",
        description: "Voxie AI personas you can chat with via webchat",
        mimeType: "application/json",
      },
      {
        uri: "ai-directory://services/third-party",
        name: "Third-Party AI Services",
        description: "Other AI services accessible by phone or webchat",
        mimeType: "application/json",
      },
    ],
  };
});

// Read resources
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const { uri } = request.params;

  if (uri === "ai-directory://services/all") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(getAllServices(), null, 2),
        },
      ],
    };
  }

  if (uri === "ai-directory://services/voxie") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(getVoxieServices(), null, 2),
        },
      ],
    };
  }

  if (uri === "ai-directory://services/third-party") {
    return {
      contents: [
        {
          uri,
          mimeType: "application/json",
          text: JSON.stringify(thirdPartyServices, null, 2),
        },
      ],
    };
  }

  throw new Error(`Unknown resource: ${uri}`);
});

// Start server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`AI Directory MCP server running (mode: ${FULL_ACCESS ? "full" : "public"})`);
}

main().catch(console.error);
