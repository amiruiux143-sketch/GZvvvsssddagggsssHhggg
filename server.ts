import express from "express";
import { createServer as createViteServer } from "vite";
import { Bot, InlineKeyboard, Keyboard } from "grammy";
import axios from "axios";

const app = express();
const PORT = 3000;

// --- TELEGRAM BOT CONFIG ---
const TOKEN = "8697269154:AAEfAldKgolRrS63sib06NHlUthZKLyaXUo";
const bot = new Bot(TOKEN);

const HADITHS = [
    "«Лучший из вас тот, кто изучает Коран и обучает ему других». (Аль-Бухари)",
    "«Поистине, дела оцениваются по намерениям...» (Аль-Бухари, Муслим)",
    "«Сильный не тот, кто побеждает в борьбе, а тот, кто сдерживает себя в порыве гнева». (Аль-Бухари)",
];

const AYATS = [
    "«Воистину, за каждой тягостью наступает облегчение». (94:5)",
    "«Поминайте Меня, и Я буду помнить о вас...» (2:152)",
    "«Господь наш! Не уклоняй наши сердца в сторону после того, как Ты наставил их на прямой путь...» (3:8)",
];

const RECITERS = [
    { id: 7, name: "Мишари Рашид Аль-Афаси" },
    { id: 3, name: "Абдуррахман ас-Судейс" },
    { id: 6, name: "Саад аль-Гамиди" },
    { id: 12, name: "Идрис Абкар" },
    { id: 10, name: "Сауд аш-Шурейм" },
];

// --- BOT LOGIC ---

async function getReciters() {
    try {
        const response = await axios.get("https://api.quran.com/api/v4/resources/recitations?language=ru");
        return response.data.recitations.map((r: any) => ({
            id: r.id,
            name: r.reciter_name,
            style: r.style || ""
        }));
    } catch (e) {
        console.error("Error fetching reciters:", e);
        return RECITERS; // Fallback to basic list
    }
}

bot.command("start", async (ctx) => {
    const keyboard = new Keyboard()
        .text("🔍 Список Сур").text("🎲 Случайная сура").row()
        .text("📜 Хадисы").text("📅 Аят дня").row()
        .text("⚙️ Помощь")
        .resized();

    await ctx.reply(
        "Добро пожаловать в Quran and Sunnah! 🌙\nБот запущен автоматически и готов к работе.\nЗдесь вы можете слушать Коран и читать хадисы.",
        { reply_markup: keyboard }
    );
});

bot.hears("⚙️ Помощь", async (ctx) => {
    await ctx.reply(
        "<b>Проект Quran and Sunnah</b>\n\nБот работает 24/7 прямо с сервера.\nПоддержка: @CHEL_111",
        { parse_mode: "HTML" }
    );
});

bot.hears("📜 Хадисы", async (ctx) => {
    const hadith = HADITHS[Math.floor(Math.random() * HADITHS.length)];
    await ctx.reply(`📜 <b>Хадис:</b>\n\n${hadith}`, { parse_mode: "HTML" });
});

bot.hears("📅 Аят дня", async (ctx) => {
    const ayat = AYATS[Math.floor(Math.random() * AYATS.length)];
    await ctx.reply(`📅 <b>Аят дня:</b>\n\n${ayat}`, { parse_mode: "HTML" });
});

bot.hears("🔍 Список Сур", async (ctx) => {
    await sendSurahList(ctx, 0);
});

// --- INLINE MODE ---
bot.on("inline_query", async (ctx) => {
    const query = ctx.inlineQuery.query.trim().toLowerCase();
    const results: any[] = [];

    if (!query) {
        // Show main menu as inline results
        results.push({
            type: "article",
            id: "menu_surahs",
            title: "🔍 Список Сур",
            description: "Открыть список всех сур Корана",
            input_message_content: {
                message_text: "/surahs"
            },
            reply_markup: new InlineKeyboard().text("Открыть список", "back_to_surahs")
        });

        results.push({
            type: "article",
            id: "menu_random",
            title: "🎲 Случайная сура",
            description: "Получить случайную суру",
            input_message_content: {
                message_text: "/random"
            }
        });

        results.push({
            type: "article",
            id: "menu_hadith",
            title: "📜 Хадисы",
            description: "Прочитать случайный хадис",
            input_message_content: {
                message_text: "📜 Хадисы"
            }
        });

        results.push({
            type: "article",
            id: "menu_ayat",
            title: "📅 Аят дня",
            description: "Прочитать аят дня",
            input_message_content: {
                message_text: "📅 Аят дня"
            }
        });

        return await ctx.answerInlineQuery(results, { cache_time: 0 });
    }
    
    try {
        const response = await axios.get("https://api.quran.com/api/v4/chapters?language=ru");
        const surahs = response.data.chapters;
        
        // Filter surahs by query
        const filteredSurahs = surahs.filter((s: any) => 
            s.name_simple.toLowerCase().includes(query) || 
            s.id.toString() === query ||
            (s.translated_name && s.translated_name.name.toLowerCase().includes(query))
        ).slice(0, 10);

        for (const surah of filteredSurahs) {
            // Add an article result for the surah itself to choose reciter
            results.push({
                type: "article",
                id: `surah_info_${surah.id}`,
                title: `${surah.id}. ${surah.name_simple}`,
                description: `Нажмите, чтобы выбрать чтеца для суры ${surah.name_simple}`,
                input_message_content: {
                    message_text: `Я хочу послушать суру ${surah.id}. ${surah.name_simple}`
                },
                reply_markup: new InlineKeyboard().text("Выбрать чтеца", `surah_${surah.id}`)
            });
        }

        // Fetch audio results in parallel for the first 3 surahs to keep it fast
        const audioPromises = [];
        for (const surah of filteredSurahs.slice(0, 3)) {
            for (const reciter of RECITERS.slice(0, 3)) {
                audioPromises.push((async () => {
                    try {
                        const audioRes = await axios.get(`https://api.quran.com/api/v4/chapter_recitations/${reciter.id}/${surah.id}`);
                        const audioUrl = audioRes.data.audio_file.audio_url;
                        return {
                            type: "audio",
                            id: `inline_${surah.id}_${reciter.id}`,
                            audio_url: audioUrl,
                            title: `${surah.id}. ${surah.name_simple} (${reciter.name})`,
                            performer: reciter.name,
                            caption: `Сура ${surah.id}: ${surah.name_simple}\nЧтец: ${reciter.name}\n@QuranChetenieBot - Quran and Sunnah`,
                        };
                    } catch (e) {
                        return null;
                    }
                })());
            }
        }

        const audioResults = (await Promise.all(audioPromises)).filter(r => r !== null);
        results.push(...audioResults);

        await ctx.answerInlineQuery(results.slice(0, 50), {
            cache_time: 0,
        });
    } catch (e) {
        console.error("Inline query error:", e);
    }
});

// Add command handlers for inline result messages
bot.command("surahs", async (ctx) => {
    await sendSurahList(ctx, 0);
});

bot.command("random", async (ctx) => {
    const surahId = Math.floor(Math.random() * 114) + 1;
    const keyboard = new InlineKeyboard();
    RECITERS.forEach(r => {
        keyboard.text(r.name, `play_${surahId}_${r.id}`).row();
    });
    await ctx.reply(`Случайная сура №${surahId}. Выберите чтеца:`, { reply_markup: keyboard });
});

bot.on("message:text", async (ctx, next) => {
    const text = ctx.message.text;
    if (text.startsWith("Я хочу послушать суру ")) {
        const match = text.match(/суру (\d+)/);
        if (match) {
            const surahId = match[1];
            await sendReciterList(ctx, surahId, 0);
            return;
        }
    }
    await next();
});

async function sendSurahList(ctx: any, page: number) {
    try {
        const response = await axios.get("https://api.quran.com/api/v4/chapters?language=ru");
        const surahs = response.data.chapters;
        const start = page * 10;
        const end = start + 10;
        const currentSurahs = surahs.slice(start, end);

        const keyboard = new InlineKeyboard();
        currentSurahs.forEach((s: any, index: number) => {
            keyboard.text(`${s.id}. ${s.name_simple}`, `surah_${s.id}`);
            if (index % 2 === 1) keyboard.row();
        });

        const nav = [];
        if (page > 0) nav.push(InlineKeyboard.text("⬅️ Назад", `page_${page - 1}`));
        if (end < surahs.length) nav.push(InlineKeyboard.text("Вперед ➡️", `page_${page + 1}`));
        
        if (nav.length > 0) keyboard.row(...nav);

        if (ctx.callbackQuery) {
            await ctx.editMessageText("Выберите суру:", { reply_markup: keyboard });
        } else {
            await ctx.reply("Выберите суру:", { reply_markup: keyboard });
        }
    } catch (e) {
        console.error(e);
        await ctx.reply("Ошибка при загрузке списка сур.");
    }
}

bot.callbackQuery(/^page_(\d+)$/, async (ctx) => {
    const page = parseInt(ctx.match![1]);
    await sendSurahList(ctx, page);
    await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^surah_(\d+)$/, async (ctx) => {
    const surahId = ctx.match![1];
    await sendReciterList(ctx, surahId, 0);
    await ctx.answerCallbackQuery();
});

async function sendReciterList(ctx: any, surahId: string, page: number) {
    try {
        const reciters = await getReciters();
        const start = page * 10;
        const end = start + 10;
        const currentReciters = reciters.slice(start, end);

        const keyboard = new InlineKeyboard();
        currentReciters.forEach((r: any) => {
            keyboard.text(`${r.name} ${r.style ? `(${r.style})` : ""}`, `play_${surahId}_${r.id}`).row();
        });

        const nav = [];
        if (page > 0) nav.push(InlineKeyboard.text("⬅️ Назад", `rpage_${surahId}_${page - 1}`));
        if (end < reciters.length) nav.push(InlineKeyboard.text("Вперед ➡️", `rpage_${surahId}_${page + 1}`));
        
        if (nav.length > 0) keyboard.row(...nav);
        keyboard.row().text("🔙 К списку сур", "back_to_surahs");

        await ctx.editMessageText(`Выберите чтеца (Страница ${page + 1}):`, { reply_markup: keyboard });
    } catch (e) {
        console.error(e);
        await ctx.reply("Ошибка при загрузке списка чтецов.");
    }
}

bot.callbackQuery(/^rpage_(\d+)_(\d+)$/, async (ctx) => {
    const [, surahId, page] = ctx.match!;
    await sendReciterList(ctx, surahId, parseInt(page));
    await ctx.answerCallbackQuery();
});

bot.callbackQuery("back_to_surahs", async (ctx) => {
    await sendSurahList(ctx, 0);
    await ctx.answerCallbackQuery();
});

bot.callbackQuery(/^play_(\d+)_(\d+)$/, async (ctx) => {
    const [, surahId, reciterId] = ctx.match!;
    await ctx.answerCallbackQuery("Загрузка...");
    
    try {
        const res = await axios.get(`https://api.quran.com/api/v4/chapter_recitations/${reciterId}/${surahId}`);
        const audioUrl = res.data.audio_file.audio_url;
        
        await ctx.replyWithAudio(audioUrl, {
            caption: `Сура ${surahId}\nПроект Quran and Sunnah`
        });
    } catch (e) {
        console.error(e);
        const keyboard = new InlineKeyboard().url("Слушать на сайте", `https://quran.com/${surahId}`);
        await ctx.reply("Не удалось отправить файл. Ссылка для прослушивания:", { reply_markup: keyboard });
    }
});

bot.hears("🎲 Случайная сура", async (ctx) => {
    const surahId = Math.floor(Math.random() * 114) + 1;
    const keyboard = new InlineKeyboard();
    RECITERS.forEach(r => {
        keyboard.text(r.name, `play_${surahId}_${r.id}`).row();
    });
    await ctx.reply(`Случайная сура №${surahId}. Выберите чтеца:`, { reply_markup: keyboard });
});

// Start the bot
bot.start();
console.log("Telegram Bot started successfully!");

// --- SERVER SETUP ---

async function startServer() {
    // API for status
    app.get("/api/status", (req, res) => {
        res.json({ status: "online", bot: "Quran and Sunnah" });
    });

    if (process.env.NODE_ENV !== "production") {
        const vite = await createViteServer({
            server: { middlewareMode: true },
            appType: "spa",
        });
        app.use(vite.middlewares);
    } else {
        app.use(express.static("dist"));
    }

    app.listen(PORT, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${PORT}`);
    });
}

startServer();
