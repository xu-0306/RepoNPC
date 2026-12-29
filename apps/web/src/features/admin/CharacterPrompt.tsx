import { useRef, useState } from "react";

import { adminCopy } from "../../i18n/adminChrome";
import {
  CHARACTER_FRAME_COUNT,
  CHARACTER_FRAME_SIZE,
  CHARACTER_SHEET_HEIGHT,
  CHARACTER_SHEET_WIDTH,
  CHARACTER_STATES,
} from "../character/CharacterRenderer";
import type { AdminLocale } from "./AdminWorkspace";

const dimensions = `${CHARACTER_SHEET_WIDTH}×${CHARACTER_SHEET_HEIGHT}`;
const cell = `${CHARACTER_FRAME_SIZE}×${CHARACTER_FRAME_SIZE}`;

const COPY = {
  "zh-TW": {
    title: "用提示詞製作新角色",
    hint: (count: number) => `${count} 組範例可編輯、複製`,
    help: "選一個範例，修改後複製到你使用的生圖工具。每個角色各生成一張 PNG，再到下方上傳，逐一預覽七種動作。編輯內容只保留在本頁。",
    profileTitle: "自訂名片角色（選填）",
    profileHint: (count: number) => `${count} 組提示詞範例，任選一組來生圖。`,
    profileHelp:
      "編輯範例，複製到生圖工具，將生成的角色圖存成 PNG。看名片時，按名片下方的「製作或更換角色」上傳。提示詞只保留在本頁。",
    preset: "角色範例",
    examples: [
      [
        "橘貓嚮導",
        "戴深藍耳機、背小挎包的橘色虎斑貓。用耳朵和尾巴表達情緒，休息時閉眼蜷睡。",
      ],
      [
        "牧羊犬巡山員",
        "繫紅領巾的黑白牧羊犬，一耳立起、一耳微垂。聆聽時耳朵輕動，開心時小幅搖尾，休息時趴下把頭枕在前腳上。每格都要留出耳尖與尾巴活動的空間。",
      ],
      [
        "白兔園丁",
        "穿綠色吊帶褲的長耳白兔，胸前別著胡蘿蔔徽章。聆聽時豎耳，思考時單耳微彎，休息時雙耳貼背、窩成一團。每格都要留足長耳伸展的空間。",
      ],
      [
        "森林信使",
        "穿松綠色短斗篷、背皮革郵包的短髮信使。走路時斗篷輕擺，休息時坐著打盹。",
      ],
      [
        "浮空機器人",
        "圓潤的白色浮空機器人，帶青色發光面板和一根天線。用燈光和天線表達情緒，休息時收起天線、閉上電子眼。",
      ],
    ],
    label: "角色生成提示詞（可編輯）",
    format: `繪製一張原創像素角色動畫圖，透明背景 PNG，${dimensions} 像素。${CHARACTER_FRAME_COUNT} 欄 × ${CHARACTER_STATES.length} 列，每格 ${cell} 像素。每格只畫同一角色的完整身體，不加格線、間隔、文字、陰影底座或背景。輪廓清楚，不要模糊邊緣。`,
    motion:
      "固定色盤、服裝、比例、視角、水平中心與接地線。四周留透明空間，不要跨格。每列從左到右畫四個連續影格，依序為起始、過渡、動作頂點、回程。相鄰影格只做小幅變化，第四格要能自然接回第一格，避免跳位或閃爍。由上到下依序畫以下七列，代號不要畫進圖中。",
    actions: {
      idle: "待機，輕輕呼吸、眨眼",
      walk: "移動，原地踏步或平穩漂浮",
      listen: "聆聽，稍微前傾再點頭",
      think: "思考，視線緩緩移向上方再回正",
      talk: "說話，開合嘴巴或讓面板明暗起伏",
      success: "完成，開心地小幅示意後回到原位",
      offline: "休息，從第一格就閉眼睡覺，保持放鬆姿勢，只有緩慢呼吸起伏",
    },
    copy: "複製提示詞",
    reset: "還原此範例",
    copied: "已複製提示詞。",
    failed: "無法自動複製，請手動複製文字。",
  },
  en: {
    title: "Create a character with a prompt",
    hint: (count: number) => `Edit and copy ${count} example prompts`,
    help: "Edit an example and copy it into your image generator. Generate a separate PNG for each character, then upload it below and preview all seven actions. Edits stay on this page only.",
    profileTitle: "Customize your card character (optional)",
    profileHint: (count: number) =>
      `Make your own character with one of ${count} example prompts.`,
    profileHelp:
      "Edit an example, copy it into your image generator and save the result as a PNG. Select “Create or change character” below your card preview to upload it. Prompt edits stay on this page only.",
    preset: "Character example",
    examples: [
      [
        "Tabby guide",
        "An orange tabby with navy headphones and a small satchel. Show emotion through the ears and tail. Curl up with eyes closed to sleep.",
      ],
      [
        "Sheepdog ranger",
        "A black and white sheepdog in a red bandana, with one ear up and the other folded. Twitch the ears to listen, wag the tail gently to celebrate and rest the head on the front paws to sleep. Leave room for the ears and tail in every cell.",
      ],
      [
        "Rabbit gardener",
        "A long-eared white rabbit wearing green overalls and a carrot pin. Raise both ears to listen, bend one ear slightly in thought and tuck the ears back to sleep in a ball. Leave room for the full length of the ears in every cell.",
      ],
      [
        "Forest courier",
        "A short-haired courier in a pine green cape with a leather mailbag. The cape sways gently when walking. Sit down to nap.",
      ],
      [
        "Hover bot",
        "A round white hovering robot with a cyan display and one antenna. Show emotion through the display and antenna. Retract the antenna and close the digital eyes to rest.",
      ],
    ],
    label: "Character prompt (editable)",
    format: `Draw one original pixel art sprite sheet as a transparent ${dimensions} PNG. Use ${CHARACTER_FRAME_COUNT} columns × ${CHARACTER_STATES.length} rows of ${cell} pixel cells. Show the same full character once per cell with crisp edges. No grid lines, gutters, text, shadow platforms or backgrounds.`,
    motion:
      "Keep the palette, outfit, scale, view, horizontal center and ground line consistent. Leave transparent space inside each cell. Draw four consecutive frames per row from left to right, starting at rest, moving through a transition to the peak, then easing back. Keep changes small, including the loop from frame four to frame one. Avoid jumps and flicker. Use these rows from top to bottom without drawing the labels.",
    actions: {
      idle: "Breathe gently and blink",
      walk: "Walk in place or glide smoothly",
      listen: "Lean in slightly and nod",
      think: "Glance slowly up and back",
      talk: "Open and close the mouth or pulse the display",
      success: "Celebrate with a small gesture and return to the starting pose",
      offline:
        "Sleep with eyes closed from the first frame, keeping the pose still except for slow breathing",
    },
    copy: "Copy prompt",
    reset: "Restore example",
    copied: "Prompt copied.",
    failed: "Could not copy automatically. Copy the text manually.",
  },
} as const;

export function CharacterPrompt({
  locale,
  placement = "workshop",
}: {
  locale: AdminLocale;
  placement?: "workshop" | "profile";
}) {
  const copy = adminCopy(locale, COPY);
  const inProfile = placement === "profile";
  const hint = inProfile ? copy.profileHint : copy.hint;
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);
  const key = `${locale}-${index}`;
  const original = [
    copy.examples[index][1],
    copy.format,
    copy.motion,
    ...CHARACTER_STATES.map(
      (state, row) => `${row + 1}. ${state} — ${copy.actions[state]}`,
    ),
  ].join("\n");
  const text = drafts[key] ?? original;

  function edit(value: string) {
    setDrafts({ ...drafts, [key]: value });
    setNotice("");
  }

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(text);
      if (field.current?.value === text) setNotice(copy.copied);
    } catch {
      if (field.current?.value !== text) return;
      field.current.select();
      setNotice(copy.failed);
    }
  }

  return (
    <details className="character-prompt">
      <summary className="character-prompt__trigger px-button">
        <svg
          aria-hidden="true"
          width="32"
          height="32"
          viewBox="0 0 16 16"
          fill="currentColor"
        >
          <path d="M1 12h2v-2h2V8h2V6h2v2h2v2H9v2H7v2H5v2H3v-2H1z" />
          <path
            fill="var(--px-celestial)"
            d="M12 0h1v2h2v1h1v1h-1v1h-2v2h-1V5h-2V4H9V3h1V2h2zM3 1h1v2h2v1H4v2H3V4H1V3h2zM13 10h1v2h2v1h-2v2h-1v-2h-2v-1h2z"
          />
        </svg>
        <span>
          <strong>{inProfile ? copy.profileTitle : copy.title}</strong>
          {hint(copy.examples.length)}
        </span>
        <svg
          aria-hidden="true"
          width="16"
          height="10"
          viewBox="0 0 8 5"
          fill="currentColor"
        >
          <path d="M0 0h2v1h1v1h2V1h1V0h2v2H7v1H6v1H5v1H3V4H2V3H1V2H0z" />
        </svg>
      </summary>
      <p>{inProfile ? copy.profileHelp : copy.help}</p>
      <label>
        {copy.preset}
        <select
          className="px-field"
          value={index}
          onChange={(event) => {
            setIndex(event.target.selectedIndex);
            setNotice("");
          }}
        >
          {copy.examples.map(([name], i) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {copy.label}
        <textarea
          className="px-field"
          ref={field}
          rows={10}
          value={text}
          onChange={(event) => edit(event.target.value)}
        />
      </label>
      <div className="character-prompt__actions">
        <button
          className="px-button px-button--primary"
          type="button"
          disabled={!text.trim()}
          onClick={copyPrompt}
        >
          {copy.copy}
        </button>
        <button
          className="px-button px-button--secondary"
          type="button"
          disabled={text === original}
          onClick={() => edit(original)}
        >
          {copy.reset}
        </button>
      </div>
      <p role="status">{notice}</p>
    </details>
  );
}
