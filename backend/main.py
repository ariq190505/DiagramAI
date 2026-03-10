from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import os
from dotenv import load_dotenv

from pathlib import Path

# Explicitly load .env from the backend directory
env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=env_path, override=True)

app = FastAPI(title="WebDiagram API")

# Allow CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class DiagramRequest(BaseModel):
    prompt: str
    diagram_type: str = "flowchart"  # default jika frontend tidak kirim
    format: str = "mermaid"      # mermaid, plantuml, d2, structurizr

# Petunjuk spesifik per jenis diagram
TYPE_INSTRUCTIONS = {
    "flowchart": (
        "Generate a Mermaid FLOWCHART (start with 'flowchart TD' or 'flowchart LR'). "
        "Use subgraphs to group layers. Apply classDef with multiple colors. "
        "Use diamond {Decision} nodes for conditions, [(DB)] for storage, [[API]] for services."
    ),
    "sequence": (
        "Generate a Mermaid SEQUENCE DIAGRAM (start with 'sequenceDiagram'). "
        "Always include 'autonumber'. Use activate/deactivate blocks. "
        "Add Note left of / Note right of for important context. "
        "Use ->> for sync calls, -->> for responses, -x for failures."
    ),
    "class": (
        "Generate a Mermaid CLASS DIAGRAM (start with 'classDiagram'). "
        "Include all attributes with types, methods with return types, and visibility (+/-/#/~). "
        "Show relationships: inheritance <|--|, composition *--|, aggregation o--|, dependency ..>. "
        "Add class annotations like <<interface>>, <<abstract>>, <<service>>."
    ),
    "erd": (
        "Generate a Mermaid ERD (start with 'erDiagram'). "
        "Include all realistic attributes with data types. "
        "Use proper cardinality: ||--o{, }|--|{, ||--||. "
        "Relationship labels must be descriptive (e.g. 'places', 'contains', 'belongs-to')."
    ),
    "mindmap": (
        "Generate a Mermaid MINDMAP (start with 'mindmap'). "
        "Use the root node as the central concept. "
        "Add at least 5 main branches with 3+ sub-branches each. "
        "Use icons where appropriate with ::icon()."
    ),
    "gantt": (
        "Generate a Mermaid GANTT chart (start with 'gantt'). "
        "Include dateFormat YYYY-MM-DD and axisFormat %b %d. "
        "Group tasks into realistic sections (Planning, Development, Testing, Deployment). "
        "Use realistic durations (5d, 2w, etc). Mark critical tasks and milestones."
    ),
    "architecture": (
        "Generate a Mermaid FLOWCHART as a system architecture diagram (start with 'flowchart TD'). "
        "Use distinct subgraphs per layer: Client, API Gateway, Services, Data, External. "
        "Use standard icons/shapes: browser (Client), gateway [[]], microservices [], databases [(DB)], queues >Queue]. "
        "Show all service connections with labeled arrows. Apply color classDef per layer."
    ),
    "state": (
        "Generate a Mermaid STATE DIAGRAM (start with 'stateDiagram-v2'). "
        "Include [*] as initial and final states. "
        "Use composite states (state X { ... }) for complex states. "
        "Label all transitions. Add note left/right for important state behavior."
    ),
    "activity": (
        "Generate a PlantUML ACTIVITY DIAGRAM (wrapped in @startuml / @enduml). "
        "Use the MODERN beta syntax (start with |Swimlane Name|). "
        "Include swimlanes to separate actors/systems (e.g. |User|, |System|, |Database|). "
        "Use start, stop, :Action;, if/else, fork/fork again/end fork, while/end while. "
        "Apply skinparam: shadowing false, roundCorner 12, ArrowColor #6C8EFF, "
        "ActivityBorderColor #4a90d9, ActivityBackgroundColor #1e3a5f, ActivityFontColor #ffffff. "
        "Make it detailed with at least 10 activity steps across multiple swimlanes."
    ),
}

@app.post("/api/generate-diagram")
async def generate_diagram(req: DiagramRequest):
    API_KEY = os.getenv("KIMI_API_KEY", "")
    if not API_KEY:
        raise HTTPException(status_code=400, detail="KIMI_API_KEY is not set in backend/.env")


    prompt = req.prompt
    diagram_type = req.diagram_type
    req_format = req.format

    # Ambil instruksi spesifik untuk jenis diagram
    type_instruction = TYPE_INSTRUCTIONS.get(diagram_type, TYPE_INSTRUCTIONS["flowchart"])
    
    format_rules = {
        "d2": "Generate a D2 (Declarative Diagramming) script. Use clean D2 syntax (A -> B: label). Do NOT use external icons (`icon:` attribute) as it causes 403 Forbidden errors. Output ONLY valid D2 script.",
        "graphviz": "Generate a Graphviz (DOT) script. Start with 'digraph G {' or 'graph G {'. Use sensible default attributes (e.g. node [shape=box, style=rounded]). Ensure it is a valid dot language file.",
        "plantuml": "Generate a PlantUML diagram (start with @startuml and end with @enduml). Use MODERN styling.",
        "mermaid": "Generate a Mermaid diagram."
    }
    format_instruction = format_rules.get(req_format, format_rules["mermaid"])

    user_message = f"[DIAGRAM FORMAT: {req_format.upper()}]\n[DIAGRAM TYPE: {diagram_type.upper()}]\nFormat Rule: {format_instruction}\nType Hint (adapt to your format): {type_instruction}\n\nUser request: {prompt}"
    
    headers = {
        "x-api-key": API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
        "User-Agent": "Roo Code/1.0" # Required for access to kimi coding
    }

    system_prompt = """You are an expert technical diagram architect with 15+ years of experience creating professional diagrams for enterprise software documentation.

Your task: Generate ONLY raw diagram code (no explanation, no markdown fences, no backticks) based on the user's description.

You MUST respond in the EXACT format requested by the user:
- If MERMAID: use classDef, rich colors (`fill`, `stroke`), but NEVER set `color:` properties in classDef. Let the application handle text colors dynamically.
- If D2 (Declarative Diagramming): use clean D2 syntax, e.g. `A -> B`. NEVER use any `icon:` properties or external image bundles.
- If GRAPHVIZ: use DOT language (digraph, node[], edge[] attributes).
- If PLANTUML: wrap in @startuml and @enduml.

═══ UNIVERSAL RULES ═══
- Output ONLY the raw code. Zero explanation, zero markdown fences.
- Make it production-quality — highly detailed, realistic names, and minimum 8-12 nodes for non-trivial requests.
- Use realistic entity names (e.g. "UserService", "PostgreSQL", "Redis Cache", "API Gateway") not generic placeholders."""

    
    data = {
        "model": "kimi-k2.5",
        "max_tokens": 4096,
        "system": system_prompt,
        "messages": [
            {"role": "user", "content": user_message}
        ],
        "temperature": 0.3
    }
    
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post("https://api.kimi.com/coding/v1/messages", headers=headers, json=data, timeout=60.0)
            response.raise_for_status()
            result = response.json()
            mermaid_code = result["content"][0]["text"]
            
            # Additional cleanup to ensure raw code
            mermaid_code = mermaid_code.strip()
            if mermaid_code.startswith("```mermaid"):
                mermaid_code = mermaid_code[10:]
            elif mermaid_code.startswith("```plantuml"):
                mermaid_code = mermaid_code[11:]
            elif mermaid_code.startswith("```"):
                mermaid_code = mermaid_code[3:]
            if mermaid_code.endswith("```"):
                mermaid_code = mermaid_code[:-3]
                
            return {"mermaid_code": mermaid_code.strip()}
        
        except Exception as e:
            print("Error calling Moonshot API:", e)
            raise HTTPException(status_code=500, detail="Failed to generate diagram from AI")


class RefineRequest(BaseModel):
    current_code: str
    action: str          # improve | simplify | expand | restyle | fix | custom
    diagram_type: str = "flowchart"
    format: str = "mermaid"
    original_prompt: str = ""
    custom_instructions: str = ""

REFINE_ACTIONS = {
    "improve": (
        "TASK: Improve the structure and clarity of this diagram. "
        "Reorganize nodes for better readability, add missing connections, "
        "fix illogical flows, improve node labels to be more descriptive, "
        "and add classDef styling if not already present. "
        "Keep all existing content but make it significantly more professional."
    ),
    "simplify": (
        "TASK: Simplify this diagram. "
        "Remove redundant or overly detailed nodes, merge similar steps, "
        "shorten labels to be concise (max 4 words per label), "
        "reduce total node count by 30-40% while keeping the core flow intact. "
        "Result should be easier to read at a glance."
    ),
    "expand": (
        "TASK: Add more detail and depth to this diagram. "
        "Add missing edge cases, error handling paths, sub-processes, "
        "additional entities/actors, and more specific labels. "
        "Use subgraphs to group related nodes. "
        "The result should be noticeably more comprehensive."
    ),
    "restyle": (
        "TASK: Restyle this diagram visually without changing its structure or logic. "
        "Apply rich classDef color schemes (use 4-6 different classes). "
        "Improve node shapes to be more semantically appropriate. "
        "Add descriptive labels to arrows. "
        "Make it look polished and production-ready."
    ),
    "fix": (
        "TASK: Fix all syntax errors in this diagram code. "
        "Correct any invalid Mermaid/PlantUML syntax, fix formatting issues, "
        "ensure all brackets and quotes are balanced, "
        "and make sure the diagram will render correctly. "
        "Do not change the diagram's intended content."
    ),
}

@app.post("/api/refine-diagram")
async def refine_diagram(req: RefineRequest):
    API_KEY = os.getenv("KIMI_API_KEY", "")
    if not API_KEY:
        raise HTTPException(status_code=400, detail="KIMI_API_KEY is not set in backend/.env")

    if req.action == "custom":
        action_instruction = f"TASK: Custom revision requested. {req.custom_instructions}\nApply this strictly to the original design intent."
    else:
        action_instruction = REFINE_ACTIONS.get(req.action, REFINE_ACTIONS["improve"])

    refine_system = """You are an expert diagram refactoring specialist.
You receive existing diagram code and a specific refinement task.
Output ONLY the refined diagram code — no explanation, no markdown fences, no backticks.
Preserve the diagram engine format (Mermaid, PlantUML, D2, or Graphviz).
If MERMAID: use classDef, rich colors (`fill`, `stroke`), but NEVER set `color:` properties in classDef. Let the application handle text colors dynamically.
Make the output production-quality."""

    user_message = (
        f"{action_instruction}\n\n"
        f"Original prompt (for context): {req.original_prompt}\n"
        f"Format requirement: MUST BE IN {req.format.upper()} format.\n\n"
        f"Current diagram code to refine:\n{req.current_code}"
    )

    headers = {
        "x-api-key": API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
        "User-Agent": "Roo Code/1.0"
    }

    data = {
        "model": "kimi-k2.5",
        "max_tokens": 4096,
        "system": refine_system,
        "messages": [{"role": "user", "content": user_message}],
        "temperature": 0.25
    }

    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                "https://api.kimi.com/coding/v1/messages",
                headers=headers, json=data, timeout=60.0
            )
            response.raise_for_status()
            result = response.json()
            refined = result["content"][0]["text"].strip()

            # Clean code fences
            for fence in ["```mermaid", "```plantuml", "```"]:
                if refined.startswith(fence):
                    refined = refined[len(fence):]
                    break
            if refined.endswith("```"):
                refined = refined[:-3]

            return {"mermaid_code": refined.strip()}

        except Exception as e:
            print("Error refining diagram:", e)
            raise HTTPException(status_code=500, detail="Failed to refine diagram")
