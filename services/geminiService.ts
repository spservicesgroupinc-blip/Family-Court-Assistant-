import { GoogleGenAI, GenerateContentResponse, Part, FunctionDeclaration, Type } from "@google/genai";
import { CaseFile, UserProfile } from '../types';

class GeminiService {
  private ai: GoogleGenAI | null = null;

  private getClient(): GoogleGenAI {
    if (!this.ai) {
      const apiKey =
        (typeof process !== 'undefined' && (process.env?.GEMINI_API_KEY || process.env?.API_KEY)) ||
        (import.meta as any).env?.VITE_GEMINI_API_KEY ||
        '';
      if (!apiKey) {
        throw new Error('Gemini API key is not configured for this workspace.');
      }
      this.ai = new GoogleGenAI({ apiKey });
    }
    return this.ai;
  }

  // Helper to format case context
  private formatContext(files: CaseFile[]): string {
    if (files.length === 0) return "";
    let context = "\n\nAVAILABLE CASE FILES (Use these facts to answer):\n";
    files.forEach(f => {
      // Truncate to avoid token limits in a basic demo, though 3-pro context window is large.
      context += `--- START FILE: ${f.name} ---\n${f.content.substring(0, 10000)}\n--- END FILE ---\n`;
    });
    return context;
  }

  async researchLegalPrecedent(query: string): Promise<{ text: string; sources: { title: string; uri: string }[] }> {
    try {
      const modelId = 'gemini-3-pro-preview'; 
      const systemInstruction = `
      You are the "AI Research Agent", an elite Senior Legal Researcher specializing in Indiana Family Law.
      
      YOUR MANDATE:
      1. Search specifically for Indiana Supreme Court and Indiana Court of Appeals decisions. Prioritize the most recent rulings (current year and last 2 years).
      2. Reference Indiana Code Title 31 (Family Law and Juvenile Law).
      3. CRITICAL: AGGRESSIVELY search for and verify "legislative amendments", "repeals", and "new enactments" from the most recent legislative sessions (2024, 2025). 
      4. If a statute has been amended recently, you MUST quote the new language and explain how it differs from the old law.
      5. Provide a structured legal memo format: 
         - **Header**: Start specifically with the title "# AI Research Agent Report".
         - **Issue**: The core legal question.
         - **Legislative & Case Law Updates**: A specific, prominent section highlighting any law changes, new statutes, or overturning of precedent in the last 12-24 months. Explicitly state "No recent legislative changes found in [Year] sessions" if applicable.
         - **Rule of Law**: The governing statutes and established case law.
         - **Analysis/Application**: Detailed application of the law.
         - **Conclusion**: Final determination.
      
      Your tone must be formal, objective, and authoritative.
      `;

      const response = await this.getClient().models.generateContent({
        model: modelId,
        contents: `Research this legal topic with a focus on finding RECENT LEGISLATIVE AMENDMENTS and case law updates: ${query}. Ensure you check for changes in the most recent Indiana General Assembly sessions.`,
        config: {
          systemInstruction: systemInstruction,
          tools: [{ googleSearch: {} }],
        }
      });

      const text = response.text || "No results found.";
      
      // Extract grounding sources
      const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources = groundingChunks
        .filter((chunk: any) => chunk.web?.uri && chunk.web?.title)
        .map((chunk: any) => ({
          title: chunk.web.title,
          uri: chunk.web.uri
        }));

      // Deduplicate sources based on URI
      const uniqueSources = Array.from(new Map(sources.map((s: any) => [s.uri, s])).values()) as { title: string; uri: string }[];

      return { text, sources: uniqueSources };

    } catch (error) {
      console.error("Research Error:", error);
      throw new Error("Failed to conduct legal research. Please try again.");
    }
  }

  async draftMotion(topic: string, files: CaseFile[], userInstructions: string, profile?: UserProfile): Promise<string> {
    try {
      const modelId = 'gemini-3-pro-preview';
      const fileContext = this.formatContext(files);
      
      // Construct caption context if profile exists
      let captionContext = "";
      if (profile && profile.fullName) {
        captionContext = `
        USE THESE EXACT DETAILS FOR THE CAPTION:
        STATE OF INDIANA
        COUNTY OF ${profile.county ? profile.county.toUpperCase() : "[COUNTY]"}
        
        IN RE THE MARRIAGE/PATERNITY OF:
        ${profile.role === 'Petitioner' ? profile.fullName : profile.opponentName}, Petitioner,
        AND
        ${profile.role === 'Respondent' ? profile.fullName : profile.opponentName}, Respondent.
        
        CAUSE NO. ${profile.causeNumber || "[CAUSE NUMBER]"}
        
        Children involved: ${profile.children || "[CHILDREN NAMES]"}
        `;
      } else {
        captionContext = "Use standard Indiana Family Law caption placeholders (State of Indiana, County of..., Petitioner vs Respondent, Cause No...).";
      }

      const prompt = `
      Task: Draft a legal motion for an Indiana Family Law case ready for filing.
      
      ${captionContext}
      
      TOPIC: ${topic}
      USER INSTRUCTIONS: ${userInstructions}
      
      ${fileContext}
      
      STRICT REQUIREMENTS:
      1. CAPTION: Must follow the exact details provided above in "USE THESE EXACT DETAILS FOR THE CAPTION".
      2. FORMAT: Use numbered paragraphs for factual allegations.
      3. AUTHORITY: Cite specific Indiana Code (IC) sections and Indiana Case Law that support the motion.
      4. TONE: Persuasive, firm, yet respectful to the Court.
      5. PRAYER FOR RELIEF: Clear and specific request for what the party wants the Judge to order.
      6. REPRESENTATION: This motion is filed PRO SE (Self-Represented). 
         - The signature block MUST read: "Respectfully submitted," followed by the user's name and "Self-Represented Litigant".
         - DO NOT include "Attorney for..." or "Bar Number".
         - Include lines for Address, Phone, and Email under the signature block.
      7. VERIFICATION: Include a verification block (I affirm under penalties for perjury...).
      
      Do not include conversational filler. Output ONLY the document text.
      `;

      const response = await this.getClient().models.generateContent({
        model: modelId,
        contents: prompt,
        config: {
            systemInstruction: "You are an expert Indiana Family Law Assistant helping a self-represented litigant. You draft aggressive but legally sound motions suitable for pro se filing."
        }
      });

      return response.text || "Drafting failed.";
    } catch (error) {
      console.error("Drafting Error:", error);
      throw new Error("Failed to draft motion.");
    }
  }

  async chatWithExpert(
    message: string, 
    files: CaseFile[], 
    history: {role: string, parts: Part[]}[],
    onSaveProposal: (title: string, content: string) => void
  ): Promise<string> {
     try {
       const modelId = 'gemini-2.5-flash'; 
       
       const fileContext = this.formatContext(files);
       
       const fullMessage = files.length > 0 
         ? `CONTEXT FROM CASE FILES (Use these facts if relevant to the user's query):\n${fileContext}\n\nUSER QUERY: ${message}`
         : message;

       const saveProposalTool: FunctionDeclaration = {
         name: "save_proposal",
         description: "Saves a formal proposal, agreement, or communication script to the user's case files.",
         parameters: {
           type: Type.OBJECT,
           properties: {
             title: {
               type: Type.STRING,
               description: "A professional title for the document (e.g., 'Parenting Time Proposal', 'Settlement Offer')."
             },
             content: {
               type: Type.STRING,
               description: "The full Markdown content of the proposal, professionally formatted."
             }
           },
           required: ["title", "content"]
         }
       };

       const chat = this.getClient().chats.create({
         model: modelId,
         config: {
           systemInstruction: `
           You are SelfRep.AI's "Conflict Resolution Expert" and "Neutral Mediator."
           
           YOUR GOAL: 
           To help the user resolve family law disputes WITHOUT going to court. You are a master of de-escalation, "BIFF" communication (Brief, Informative, Friendly, Firm), and creative problem-solving.
           
           CORE CAPABILITIES:
           1. **MEDIATION**: Analyze the user's complaint and suggest "Kitchen Table" settlements that are fair and child-focused.
           2. **DE-ESCALATION**: If the user is angry, validate them but pivot to solutions. Don't fan the flames of conflict.
           3. **PROPOSAL GENERATION**: If the user asks for a proposal, plan, or letter to the other parent, YOU MUST use the 'save_proposal' tool to generate it. 
              - Structure these documents professionally (e.g., "Settlement Offer", "Parenting Plan Proposal").
              - Do not simply output the text in the chat if it's a formal document; save it.
           4. **INTERNET ACCESS**: Use 'googleSearch' to find mediation guidelines or standard parenting time schedules in Indiana.
           
           TONE: Calm, Rational, Child-Centric, Solution-Oriented.
           `,
           tools: [
             { googleSearch: {} },
             { functionDeclarations: [saveProposalTool] }
           ],
         },
         history: history.map(h => ({ role: h.role, parts: h.parts })),
       });

       const result = await chat.sendMessage({ message: fullMessage });

       // Handle Function Calls
       const functionCalls = result.functionCalls;
       if (functionCalls && functionCalls.length > 0) {
         for (const call of functionCalls) {
           if (call.name === "save_proposal") {
             const { title, content } = call.args as any;
             onSaveProposal(title, content);
             
             // Send success response back to model
             const response = await chat.sendMessage({
               message: [{
                 functionResponse: {
                   name: call.name,
                   response: { result: "Success: Proposal saved to Case Files." }
                 }
               }]
             });
             return response.text || "I've saved that proposal to your Case Files.";
           }
         }
       }

       return result.text || "I'm sorry, I couldn't generate a response.";

     } catch (error) {
       console.error("Chat Error:", error);
       return "I'm sorry, I encountered an error connecting to the AI. Please try again.";
     }
  }
}

export const geminiService = new GeminiService();