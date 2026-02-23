/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  Play, 
  HelpCircle, 
  Quote, 
  Calendar, 
  Shuffle, 
  MessageSquare, 
  Copy, 
  Check,
  ExternalLink,
  Github,
  Terminal,
  Cpu
} from 'lucide-react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { atomDark } from 'react-syntax-highlighter/dist/esm/styles/prism';

const BOT_CODE = `import asyncio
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

# --- ДАННЫЕ ---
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
        "Добро пожаловать в SQUWIZ! 🌙\\nЗдесь вы можете слушать Коран, читать хадисы и получать вдохновение на каждый день.",
        reply_markup=builder.as_markup(resize_keyboard=True)
    )

@dp.message(F.text == "⚙️ Помощь")
async def cmd_help(message: types.Message):
    await message.answer(
        f"<b>Проект SQUWIZ</b>\\n\\nБот создан для удобного прослушивания Священного Корана.\\n"
        f"Поддержка: {SUPPORT_CONTACT}\\n\\nПусть это принесет вам пользу!",
        parse_mode="HTML"
    )

@dp.message(F.text == "📜 Хадисы")
async def send_hadith(message: types.Message):
    hadith = random.choice(HADITHS)
    await message.answer(f"📜 <b>Хадис:</b>\\n\\n{hadith}", parse_mode="HTML")

@dp.message(F.text == "📅 Аят дня")
async def send_ayat(message: types.Message):
    ayat = random.choice(AYATS)
    await message.answer(f"📅 <b>Аят дня:</b>\\n\\n{ayat}", parse_mode="HTML")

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
        await message.answer("Произошла ошибка при получении списка сур.")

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
                caption=f"Сура {surah_id}\\nПроект SQUWIZ"
            )
        else:
            builder = InlineKeyboardBuilder()
            builder.add(InlineKeyboardButton(text="Слушать на сайте", url=f"https://quran.com/{surah_id}"))
            await callback.message.answer(
                "Не удалось загрузить аудиофайл. Ссылка:",
                reply_markup=builder.as_markup()
            )
    except Exception as e:
        logging.error(f"Error in play_audio: {e}")
        await callback.message.answer("Ошибка при отправке аудио.")

@dp.message(F.text == "🎲 Случайная сура")
async def random_surah(message: types.Message):
    surah_id = random.randint(1, 114)
    builder = InlineKeyboardBuilder()
    for reciter in RECITERS:
        builder.add(InlineKeyboardButton(
            text=reciter['name'], 
            callback_data=f"play_{surah_id}_{reciter['id']}")
        )
    builder.adjust(1)
    await message.answer(f"Случайная сура №{surah_id}. Выберите чтеца:", reply_markup=builder.as_markup())

async def main():
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())`;

export default function App() {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'features' | 'code'>('features');
  const [status, setStatus] = useState<'online' | 'offline'>('offline');

  useEffect(() => {
    fetch('/api/status')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'online') setStatus('online');
      })
      .catch(() => setStatus('offline'));
  }, []);

  const handleCopy = () => {
    navigator.clipboard.writeText(BOT_CODE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-emerald-500/30">
      {/* Navigation */}
      <nav className="border-b border-white/5 bg-black/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-black" />
            </div>
            <span className="text-xl font-bold tracking-tight">Quran and Sunnah</span>
            <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${status === 'online' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-500'}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${status === 'online' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
              {status}
            </div>
          </div>
          <div className="flex items-center gap-6">
            <button 
              onClick={() => setActiveTab('features')}
              className={`text-sm font-medium transition-colors ${activeTab === 'features' ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'}`}
            >
              Особенности
            </button>
            <button 
              onClick={() => setActiveTab('code')}
              className={`text-sm font-medium transition-colors ${activeTab === 'code' ? 'text-emerald-400' : 'text-zinc-400 hover:text-white'}`}
            >
              Исходный код
            </button>
            <a 
              href="https://t.me/CHEL_111" 
              target="_blank" 
              rel="noopener noreferrer"
              className="px-4 py-2 bg-emerald-500 text-black text-sm font-bold rounded-full hover:bg-emerald-400 transition-all active:scale-95"
            >
              Поддержка
            </a>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {activeTab === 'features' ? (
            <motion.div
              key="features"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-20"
            >
              {/* Hero Section */}
              <section className="text-center space-y-6 pt-12">
                <motion.h1 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-6xl md:text-8xl font-black tracking-tighter uppercase leading-none"
                >
                  Quran and Sunnah <br />
                  <span className="text-emerald-500">PLATFORM</span>
                </motion.h1>
                <div className="flex items-center justify-center gap-2 text-emerald-500 font-mono text-sm">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-ping" />
                  BOT IS LIVE AND RUNNING 24/7
                </div>
                <p className="text-zinc-400 text-lg max-w-2xl mx-auto font-medium">
                  Профессиональное решение для прослушивания Корана в Telegram. 
                  Асинхронный бот на aiogram 3.x с интеграцией Quran.com API.
                </p>
                <div className="flex justify-center gap-4 pt-4">
                  <button 
                    onClick={() => setActiveTab('code')}
                    className="flex items-center gap-2 px-8 py-4 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-all"
                  >
                    <Terminal className="w-5 h-5" />
                    Получить код
                  </button>
                  <a 
                    href="https://t.me/CHEL_111"
                    className="flex items-center gap-2 px-8 py-4 border border-white/10 font-bold rounded-xl hover:bg-white/5 transition-all"
                  >
                    <MessageSquare className="w-5 h-5" />
                    Связаться
                  </a>
                </div>
              </section>

              {/* Features Grid */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <FeatureCard 
                  icon={<Play className="w-6 h-6" />}
                  title="Прослушивание"
                  description="Удобный список сур с пагинацией и выбором из ТОП-5 популярных чтецов мира."
                />
                <FeatureCard 
                  icon={<Shuffle className="w-6 h-6" />}
                  title="Случайная сура"
                  description="Функция для тех, кто хочет открыть для себя новые аяты в случайном порядке."
                />
                <FeatureCard 
                  icon={<Quote className="w-6 h-6" />}
                  title="Хадисы и Аяты"
                  description="Ежедневные цитаты и хадисы для духовного роста и вдохновения."
                />
                <FeatureCard 
                  icon={<Cpu className="w-6 h-6" />}
                  title="Асинхронность"
                  description="Построен на aiogram 3.x и asyncio для максимальной производительности."
                />
                <FeatureCard 
                  icon={<Calendar className="w-6 h-6" />}
                  title="Аят дня"
                  description="Случайный аят из подготовленного списка для ежедневного размышления."
                />
                <FeatureCard 
                  icon={<HelpCircle className="w-6 h-6" />}
                  title="Поддержка"
                  description="Встроенная система помощи и прямая связь с разработчиком проекта."
                />
              </section>

              {/* API Section */}
              <section className="bg-zinc-900/50 border border-white/5 rounded-3xl p-12 flex flex-col md:flex-row items-center gap-12">
                <div className="flex-1 space-y-6">
                  <h2 className="text-4xl font-bold tracking-tight">Интеграция с Quran.com</h2>
                  <p className="text-zinc-400 leading-relaxed">
                    Бот использует официальный API Quran.com для получения актуальных списков глав и ссылок на высококачественные аудиозаписи. Это гарантирует точность и надежность контента.
                  </p>
                  <ul className="space-y-3 text-sm text-emerald-400 font-mono">
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4" /> v4 Chapter API
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4" /> Recitations Audio API
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="w-4 h-4" /> Multi-reciter support
                    </li>
                  </ul>
                </div>
                <div className="flex-1 w-full bg-black rounded-2xl p-6 border border-white/10 shadow-2xl">
                  <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-4">
                    <div className="w-3 h-3 rounded-full bg-red-500" />
                    <div className="w-3 h-3 rounded-full bg-yellow-500" />
                    <div className="w-3 h-3 rounded-full bg-green-500" />
                    <span className="text-xs text-zinc-500 ml-2 font-mono">api_request.py</span>
                  </div>
                  <pre className="text-sm font-mono text-emerald-500/80 overflow-x-auto">
                    {`async def get_surahs():
  url = "https://api.quran.com/..."
  async with session.get(url) as r:
    return await r.json()`}
                  </pre>
                </div>
              </section>
            </motion.div>
          ) : (
            <motion.div
              key="code"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight">Python Source Code</h2>
                  <p className="text-zinc-400 text-sm mt-1">aiogram 3.x • asyncio • aiohttp</p>
                </div>
                <button 
                  onClick={handleCopy}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black font-bold rounded-lg hover:bg-emerald-400 transition-all active:scale-95"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Скопировано!' : 'Копировать код'}
                </button>
              </div>

              <div className="rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
                <SyntaxHighlighter 
                  language="python" 
                  style={atomDark}
                  customStyle={{
                    margin: 0,
                    padding: '2rem',
                    fontSize: '0.9rem',
                    lineHeight: '1.5',
                    background: '#000'
                  }}
                >
                  {BOT_CODE}
                </SyntaxHighlighter>
              </div>

              <div className="p-6 bg-zinc-900/50 border border-white/5 rounded-2xl flex items-start gap-4">
                <div className="p-3 bg-emerald-500/10 rounded-xl">
                  <HelpCircle className="w-6 h-6 text-emerald-500" />
                </div>
                <div>
                  <h4 className="font-bold text-white">Как запустить?</h4>
                  <p className="text-zinc-400 text-sm mt-1 leading-relaxed">
                    1. Установите зависимости: <code className="bg-black px-2 py-0.5 rounded text-emerald-400">pip install aiogram aiohttp</code><br />
                    2. Вставьте ваш токен в переменную <code className="text-emerald-400">TOKEN</code>.<br />
                    3. Запустите скрипт: <code className="bg-black px-2 py-0.5 rounded text-emerald-400">python bot.py</code>
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="border-t border-white/5 py-12 mt-20">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2 opacity-50">
            <BookOpen className="w-5 h-5" />
            <span className="font-bold tracking-tight">Quran and Sunnah</span>
          </div>
          <p className="text-zinc-500 text-sm">
            © 2026 Quran and Sunnah Project. Разработано для сообщества.
          </p>
          <div className="flex items-center gap-4">
            <a href="#" className="text-zinc-400 hover:text-white transition-colors">
              <Github className="w-5 h-5" />
            </a>
            <a href="https://t.me/CHEL_111" className="text-zinc-400 hover:text-white transition-colors">
              <ExternalLink className="w-5 h-5" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="p-8 bg-zinc-900/30 border border-white/5 rounded-3xl hover:border-emerald-500/30 transition-all group">
      <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-emerald-500 group-hover:text-black transition-all">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-3">{title}</h3>
      <p className="text-zinc-400 text-sm leading-relaxed">
        {description}
      </p>
    </div>
  );
}
