import asyncio
import logging
import random
from aiogram import Bot, Dispatcher, types, F
from aiogram.filters import Command
from aiogram.utils.keyboard import InlineKeyboardBuilder, ReplyKeyboardBuilder
from aiogram.types import InlineKeyboardButton, InlineKeyboardMarkup
import aiohttp

# --- КОНФИГУРАЦИЯ ---
TOKEN = "8697269154:AAEfAldKgolRrS63sib06NHlUthZKLyaXUo"
SUPPORT_CONTACT = "@CHEL_111"

# Логирование
logging.basicConfig(level=logging.INFO)

# Инициализация бота и диспетчера
bot = Bot(token=TOKEN)
dp = Dispatcher()

# --- ДАННЫЕ (Примеры) ---
HADITHS = [
    "«Лучший из вас тот, кто изучает Коран и обучает ему других». (Аль-Бухари)",
    "«Поистине, дела оцениваются по намерениям...» (Аль-Бухари, Муслим)",
    "«Сильный не тот, кто побеждает в борьбе, а тот, кто сдерживает себя в порыве гнева». (Аль-Бухари)",
]

AYATS = [
    "«Воистину, за каждой тягостью наступает облегчение». (94:5)",
    "«Поминайте Меня, и Я буду помнить о вас...» (2:152)",
    "«Господь наш! Не уклоняй наши сердца в сторону после того, как Ты наставил их на прямой путь...» (3:8)",
]

RECITERS = [
    {"id": 7, "name": "Мишари Рашид Аль-Афаси"},
    {"id": 3, "name": "Абдуррахман ас-Судейс"},
    {"id": 6, "name": "Саад аль-Гамиди"},
    {"id": 12, "name": "Идрис Абкар"},
    {"id": 10, "name": "Сауд аш-Шурейм"},
]

# --- ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ ---
async def get_surahs():
    async with aiohttp.ClientSession() as session:
        async with session.get("https://api.quran.com/api/v4/chapters?language=ru") as resp:
            data = await resp.json()
            return data['chapters']

async def get_audio_url(reciter_id, chapter_id):
    # Quran.com API v4 для получения аудио
    url = f"https://api.quran.com/api/v4/chapter_recitations/{reciter_id}/{chapter_id}"
    async with aiohttp.ClientSession() as session:
        async with session.get(url) as resp:
            if resp.status == 200:
                data = await resp.json()
                return data['audio_file']['audio_url']
    return None

# --- ОБРАБОТЧИКИ ---

@dp.message(Command("start"))
async def cmd_start(message: types.Message):
    builder = ReplyKeyboardBuilder()
    builder.row(types.KeyboardButton(text="🔍 Список Сур"), types.KeyboardButton(text="🎲 Случайная сура"))
    builder.row(types.KeyboardButton(text="📜 Хадисы"), types.KeyboardButton(text="📅 Аят дня"))
    builder.row(types.KeyboardButton(text="⚙️ Помощь"))
    
    await message.answer(
        "Добро пожаловать в SQUWIZ! 🌙\nЗдесь вы можете слушать Коран, читать хадисы и получать вдохновение на каждый день.",
        reply_markup=builder.as_markup(resize_keyboard=True)
    )

@dp.message(F.text == "⚙️ Помощь")
async def cmd_help(message: types.Message):
    await message.answer(
        f"<b>Проект SQUWIZ</b>\n\nБот создан для удобного прослушивания Священного Корана.\n"
        f"Поддержка: {SUPPORT_CONTACT}\n\nПусть это принесет вам пользу!",
        parse_mode="HTML"
    )

@dp.message(F.text == "📜 Хадисы")
async def send_hadith(message: types.Message):
    hadith = random.choice(HADITHS)
    await message.answer(f"📜 <b>Хадис:</b>\n\n{hadith}", parse_mode="HTML")

@dp.message(F.text == "📅 Аят дня")
async def send_ayat(message: types.Message):
    ayat = random.choice(AYATS)
    await message.answer(f"📅 <b>Аят дня:</b>\n\n{ayat}", parse_mode="HTML")

@dp.message(F.text == "🔍 Список Сур")
async def show_surahs(message: types.Message, page: int = 0):
    try:
        surahs = await get_surahs()
        start_idx = page * 10
        end_idx = start_idx + 10
        current_surahs = surahs[start_idx:end_idx]
        
        builder = InlineKeyboardBuilder()
        for surah in current_surahs:
            builder.add(InlineKeyboardButton(
                text=f"{surah['id']}. {surah['name_simple']}", 
                callback_data=f"surah_{surah['id']}")
            )
        builder.adjust(2)
        
        # Пагинация
        nav_buttons = []
        if page > 0:
            nav_buttons.append(InlineKeyboardButton(text="⬅️ Назад", callback_data=f"page_{page-1}"))
        if end_idx < len(surahs):
            nav_buttons.append(InlineKeyboardButton(text="Вперед ➡️", callback_data=f"page_{page+1}"))
        
        if nav_buttons:
            builder.row(*nav_buttons)
            
        await message.answer("Выберите суру из списка:", reply_markup=builder.as_markup())
    except Exception as e:
        logging.error(f"Error in show_surahs: {e}")
        await message.answer("Произошла ошибка при получении списка сур. Попробуйте позже.")

@dp.callback_query(F.data.startswith("page_"))
async def process_pagination(callback: types.CallbackQuery):
    page = int(callback.data.split("_")[1])
    await callback.message.delete()
    await show_surahs(callback.message, page)

@dp.callback_query(F.data.startswith("surah_"))
async def select_reciter(callback: types.CallbackQuery):
    surah_id = callback.data.split("_")[1]
    builder = InlineKeyboardBuilder()
    for reciter in RECITERS:
        builder.add(InlineKeyboardButton(
            text=reciter['name'], 
            callback_data=f"play_{surah_id}_{reciter['id']}")
        )
    builder.adjust(1)
    await callback.message.edit_text("Выберите чтеца:", reply_markup=builder.as_markup())

@dp.callback_query(F.data.startswith("play_"))
async def play_audio(callback: types.CallbackQuery):
    _, surah_id, reciter_id = callback.data.split("_")
    await callback.answer("Загрузка аудио...")
    
    try:
        audio_url = await get_audio_url(reciter_id, surah_id)
        if audio_url:
            await callback.message.answer_audio(
                audio=audio_url,
                caption=f"Сура {surah_id}\nПроект SQUWIZ"
            )
        else:
            builder = InlineKeyboardBuilder()
            builder.add(InlineKeyboardButton(text="Слушать на сайте", url=f"https://quran.com/{surah_id}"))
            await callback.message.answer(
                "Не удалось загрузить аудиофайл напрямую. Вы можете прослушать его по ссылке:",
                reply_markup=builder.as_markup()
            )
    except Exception as e:
        logging.error(f"Error in play_audio: {e}")
        await callback.message.answer("Ошибка при отправке аудио. Попробуйте другого чтеца.")

@dp.message(F.text == "🎲 Случайная сура")
async def random_surah(message: types.Message):
    surah_id = random.randint(1, 114)
    # Сразу предлагаем чтеца для случайной суры
    builder = InlineKeyboardBuilder()
    for reciter in RECITERS:
        builder.add(InlineKeyboardButton(
            text=reciter['name'], 
            callback_data=f"play_{surah_id}_{reciter['id']}")
        )
    builder.adjust(1)
    await message.answer(f"Случайная сура №{surah_id}. Выберите чтеца:", reply_markup=builder.as_markup())

# --- ЗАПУСК ---
async def main():
    await dp.start_polling(bot)

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except (KeyboardInterrupt, SystemExit):
        logging.info("Бот остановлен")
