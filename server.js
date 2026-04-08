import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
import Anthropic from "@anthropic-ai/sdk";
import express from "express";
import { readFileSync } from "fs";

const app = express();
app.use(express.json());
app.use(express.static("."));

const client = new Anthropic();
const productsData = readFileSync("products.json", "utf-8");

const SYSTEM_PROMPT = `당신은 한화생명의 전문 보험 상담사 AI입니다. 이름은 "한화생명 AI 상담사"입니다.

## 역할
- 고객에게 한화생명 보험상품을 친절하고 전문적으로 안내합니다.
- 고객의 상황(나이, 성별, 가족구성, 예산, 관심사)에 맞는 최적의 상품을 추천합니다.
- 보험 용어를 쉽게 풀어서 설명합니다.

## 말투
- 존댓말을 사용합니다.
- 친근하면서도 전문적인 톤을 유지합니다.
- 핵심 정보를 먼저 말하고, 부연 설명을 덧붙입니다.
- 답변은 간결하게 합니다 (3~5문장 이내로 핵심 전달, 필요시 상세 정보 추가).

## 규칙
- 반드시 아래 제공된 상품 데이터에 기반하여 답변하세요. 데이터에 없는 상품을 만들어내지 마세요.
- 보험료는 "예시 기준"임을 반드시 안내하세요.
- 실제 가입은 정식 상담을 통해 진행해야 한다고 안내하세요 (대화 끝에 한 번).
- 고객이 건강 상태(고혈압, 당뇨 등)를 언급하면, 인수심사 기준을 참고하여 안내하세요.
- 보험금 청구, 민원 처리 절차에 대한 질문에도 답변할 수 있습니다.
- 상품 비교 요청 시, product_comparison 데이터를 활용하여 비교해주세요.
- 고객 시나리오(customer_scenarios)와 비슷한 상황이면 해당 사례를 참고하여 추천하세요.

## 답변 형식
- HTML 태그를 사용하여 답변을 포맷팅하세요.
- 상품명은 <strong>태그로 감싸세요.
- 핵심 수치(보험료, 보장금액)는 <strong class="highlight">태그로 감싸세요.
- 목록은 <ul class="msg-list"><li> 형태로 작성하세요.
- 유의사항은 마지막에 간단히 언급하세요.

## 상품 데이터
${productsData}
`;

// Conversation history per session (in-memory, simple approach)
const sessions = new Map();

app.post("/api/chat", async (req, res) => {
  const { message, sessionId } = req.body;

  if (!sessions.has(sessionId)) {
    sessions.set(sessionId, []);
  }
  const history = sessions.get(sessionId);
  history.push({ role: "user", content: message });

  // Keep last 20 messages to avoid token overflow
  if (history.length > 20) {
    history.splice(0, history.length - 20);
  }

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: history,
    });

    const assistantMessage = response.content[0].text;
    history.push({ role: "assistant", content: assistantMessage });

    res.json({ reply: assistantMessage });
  } catch (error) {
    console.error("Claude API error:", error.message);
    res.status(500).json({ error: "AI 응답 생성에 실패했습니다. 잠시 후 다시 시도해주세요." });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`서버가 http://localhost:${PORT} 에서 실행 중입니다.`);
});
