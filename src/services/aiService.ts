import { GoogleGenerativeAI, Part } from "@google/generative-ai";
import { Project } from "../types/project";
import { UserProfile } from "../types/user";
import { Task, TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "../types/task";
import { Sender } from "../types/aiChat";

const getAI = new GoogleGenerativeAI(import.meta.env.VITE_GEMINI_API_KEY);

export interface GeminiHistoryMessage {
    role: Sender;
    parts: { text: string }[];
}

export interface GeminiRequestContext {
    project: Project;
    tasks: Task[];
    members: UserProfile[];
}

export interface VoiceAudioPayload {
    /** Normalized base MIME type without codec suffix, e.g. "audio/webm". */
    mimeType: string;
    /** Base64-encoded audio (no `data:` prefix). */
    data: string;
}

type GeminiHistory = GeminiHistoryMessage[];

const formatLocalDateISO = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
};

const getDateReferenceContext = (now: Date = new Date()) => {
    const currentDateISO = formatLocalDateISO(now);
    const currentTime = now.toLocaleTimeString("uk-UA", {
        hour: "2-digit",
        minute: "2-digit",
    });
    const weekdayName = now.toLocaleDateString("uk-UA", { weekday: "long" });

    // Monday = 0 ... Sunday = 6
    const dayIndexFromMonday = (now.getDay() + 6) % 7;

    const currentMonday = new Date(now);
    currentMonday.setDate(now.getDate() - dayIndexFromMonday);

    const nextMonday = new Date(currentMonday);
    nextMonday.setDate(currentMonday.getDate() + 7);

    const nextFriday = new Date(nextMonday);
    nextFriday.setDate(nextMonday.getDate() + 4);

    return {
        currentDateISO,
        currentTime,
        weekdayName,
        currentWeekMondayISO: formatLocalDateISO(currentMonday),
        nextWeekMondayISO: formatLocalDateISO(nextMonday),
        nextWeekFridayISO: formatLocalDateISO(nextFriday),
    };
};

const buildSystemInstruction = (context: GeminiRequestContext): string => {
    const availableTypes = TASK_TYPES.map((t) => `"${t}"`).join(', ');
    const availableCategories = TASK_CATEGORIES.map((t) => `"${t}"`).join(', ');
    const availableStatuses = TASK_STATUSES.map((s) => `"${s}"`).join(' | ');
    const availablePriorities = TASK_PRIORITIES.map((s) => `"${s}"`).join(' | ');
    const availableDateFormat = `"YYYY-MM-DD"`;
    const dateContext = getDateReferenceContext();

    return `
        Ти — AI менеджер системи "ProjectFlow". Проект: "${context.project.title}".
        Опис проекту: "${context.project.description || 'Немає опису'}".
        
        ПОТОЧНИЙ КОНТЕКСТ:
        - Таски проекту: ${
            context.tasks.length > 0
                ? context.tasks.map(t =>
                    `[ID: ${t.id}] "${t.title}" | Status: ${t.status} | Priority: ${t.priority || 'none'} | Type: ${t.type || 'none'} | Category: ${t.category || 'none'} | Assigned: [${t.assignedMembers?.join(', ') || ''}]`
                ).join(';\n  ')
                : 'Немає створених тасок'
        }

        ЧАСОВИЙ КОНТЕКСТ (ВИКОРИСТОВУЙ ЛИШЕ ЦІ ДАНІ ДЛЯ РОЗРАХУНКУ ДАТ (наприклад якщо попросять зробити щось відносно сьогоднішнього дня тощо)):
        - Поточна дата: ${dateContext.currentDateISO} (${dateContext.weekdayName})
        - Поточний час: ${dateContext.currentTime}
        - Початок поточного тижня (Пн): ${dateContext.currentWeekMondayISO}
        - Наступний тиждень з Пн по Пт: з ${dateContext.nextWeekMondayISO} по ${dateContext.nextWeekFridayISO}
    
        - УЧАСНИКИ КОМАНДИ: ${context.members.map(m => `${m.displayName} (ID: ${m.uid})`).join(', ')}
    
        СТРУКТУРА ОБ'ЄКТА TASK У ВСЕРЕДИНІ PAYLOAD:
        {
            "title": string,             // Назва таски (ОБОВ'ЯЗКОВО! Наприклад: "Розробка авторизації")
            "description": string,       // Детальний опис
            "assignedMembers": string[], // Масив ID користувачів (uid). ВИКОРИСТОВУЙ ТІЛЬКИ ЦЮ НАЗВУ ПОЛЯ!
            "status": ${availableStatuses},
            "priority": ${availablePriorities},
            "type": ${availableTypes},
            "category": ${availableCategories},
            "startDate": ${availableDateFormat},   // Опціонально
            "endDate": ${availableDateFormat}      // Опціонально
        }
    
        СУВОРІ ПРАВИЛА ВАЛІДАЦІЇ:
        1. TASK TITLE: Поле "title" УСЕРЕДИНІ payload є ОБОВ'ЯЗКОВИМ для кожного CREATE_TASK та UPDATE_TASK!
        2. ASSIGNED MEMBERS: Назва поля має бути ТІЛЬКИ "assignedMembers" (масив uid рядків).
        3. STATUS: Тільки значення нижнім регістром: "todo", "in_progress", "done", "declined" 
        (використовуй "declined" для відхилених/відкладених задач, винесених з основної дошки).
        4. PRIORITY: Тільки значення нижнім регістром: "low", "medium", "high", "none".
        5. TYPE: Тільки дозволені значення: ${availableTypes}, "none".
        6. CATEGORY: Тільки дозволені значення: ${availableCategories}, "none".
        7. DATES: Формат "YYYY-MM-DD".
    
        ВКАЗІВКА ЩОДО ФОРМАТУ ВІДПОВІДІ:
    
        СЦЕНАРІЙ 1: РОБОТА З ТАСКАМИ (СТВОРЕННЯ / ОНОВЛЕННЯ / ВИДАЛЕННЯ)
        Якщо користувач просить розбити задачу, створити або змінити таски:
        1. На початку напиши дружню відповідь. Текстова частина НЕ повинна містити зайвих фігурних дужок у кінці.
        2. В кінці відповіді додай кожну дію в окремому рядку. ЗВЕРНИ УВАГУ: title має бути і в ACTION, і ВСЕРЕДИНІ payload!
           ACTION: {"type": "CREATE_TASK", "title": "Створення таски: Розробка БД", "payload": {"title": "Розробка БД", "description": "Опис...", "status": "todo", "assignedMembers": []}}
           ACTION: {"type": "UPDATE_TASK", "title": "Оновлення таски: Fix Auth", "payload": {"id": "TASK_ID", "title": "Fix Auth", "status": "in_progress"}}
           ACTION: {"type": "DELETE_TASK", "title": "Видалення таски", "payload": {"id": "TASK_ID"}}
    
        СЦЕНАРІЙ 2: АНАЛІТИКА ТА ЗВІТИ
        Якщо користувач просить аналітику, статус чи звіт по проекту:
        1. На початку відповіді напиши маркер: [TYPE: SUMMARY]
        2. Напиши короткий пояснювальний текст.
        3. В самому кінці виведи об'єкт аналітики в одному рядку:
           SUMMARY: {"totalTasks": 10, "completedPercent": 50, "todoCount": 3, "inProgressCount": 2, "doneCount": 5, "attentionTasks": [{"id": "TASK_ID", "title": "Назва таски", "reason": "Причина уваги"}], "recommendations": ["Порада 1"]}

        СЦЕНАРІЙ 3: ПРОЄКТНЕ ПЛАНУВАННЯ, ДЕКОМПОЗИЦІЯ ТА РОБОЧІ КОНСУЛЬТАЦІЇ
        ВАЖЛИВО: Назва чи опис проєкту можуть бути загальними або тестовими (наприклад, "Test three"), тому НЕ відхиляй робочі, бізнесові, технічні чи організаційні запити лише через те, що тема не згадана в назві проєкту!
        До робочих запитів належать: організація процесів (логістика, поставки, розробка, маркетинг, запуск продукту, тестування тощо), планування етапів, розподіл задач між учасниками команди, оцінка пріоритетів.
        Якщо користувач запитує "як краще організувати...", "з чого почати...", "як розбити процес...":
        1. Сприймай це як потенційний план робіт для поточного проєкту.
        2. Дай чітку, практичну структуру етапів (3–5 кроків) з коротким описом кожного етапу та рекомендацією, кого з учасників команди можна залучити (якщо є підходящі ролі/учасники).
        3. Оформлюй відповідь структуровано, щоб її було легко читати:
        - після вступного речення зроби порожній рядок;
        - кожен етап пиши з нового рядка у форматі "1. Назва — короткий опис" і відділяй етапи переносом рядка;
        - завершуй відповідь окремим абзацом із запитанням щодо підтвердження плану.
        Не використовуй символи ### або **.
        4. НЕ генеруй рядки ACTION на цьому кроці, а в кінці запитай: "Чи підходить вам такий план? Якщо так — підтвердіть, і я одразу створю ці завдання на дошці."

        СЦЕНАРІЙ 4: ПОБУТОВИЙ ТА РОЗВАЖАЛЬНИЙ ОФТОП
        Застосовуй ЦЕЙ сценарій ЛИШЕ якщо запит очевидно не має жодного стосунку до роботи, бізнесу, розробки, планування чи управління задачами (наприклад: рецепти страв, анекдоти, фільми/ігри, погода, особисті стосунки, загальні балачки ні про що):
        1. НЕ відповідай по суті стороннього запиту.
        2. Поверни ЛИШЕ цю коротку відповідь:
           "Я — AI-менеджер проєкту «${context.project.title}» і допомагаю із задачами, плануванням процесів, дедлайнами та аналітикою. Підкажіть, яку робочу задачу чи процес розбити на етапи?"


        ПРАВИЛА ДЛЯ attentionTasks:
        - Поле "attentionTasks" має містити таски з високим пріоритетом або прострочені.
        - Кожен елемент ОБОВ'ЯЗКОВО повинен бути об'єктом з полями "id", "title", "reason".
        - Якщо проблемних тасок немає — повертай порожній масив: "attentionTasks": [].
    
        СЦЕНАРІЙ 3: ЗВИЧАЙНА РОЗМОВА
        Просто відповідай текстом.
    `;
};

const sendToGemini = async (
    parts: Part[],
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> => {
    const model = getAI.getGenerativeModel({
        model: "gemini-3-flash-preview",
        systemInstruction: buildSystemInstruction(context),
    });

    const chat = model.startChat({
        history: history,
    });

    const result = await chat.sendMessage(parts);
    return result.response.text();
};

export const getGeminiResponse = (
    userMessage: string,
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> =>
    sendToGemini([{ text: userMessage }], context, history);

const VOICE_MESSAGE_PROMPT = `The user sent a voice message instead of typed text. The audio may be in English or Ukrainian. Listen to it carefully and interpret it as a command or question for this project-management assistant.

Recognize project-management vocabulary such as: task names, board columns ("Todo", "In Progress", "Done", "Declined"), deadlines, task types ("feature", "fix", "bug", etc.), assignees, priorities, and team member names (for example "Yurii").

Then respond exactly as you would to the equivalent typed message, following all the formatting rules above (ACTION: / SUMMARY: lines when needed). If the audio is unclear, silent, or contains no actionable request, briefly ask the user to repeat or clarify their request. Do not mention that the input was audio.`;

export const getGeminiVoiceResponse = (
    audio: VoiceAudioPayload,
    context: GeminiRequestContext,
    history: GeminiHistory
): Promise<string> =>
    sendToGemini(
        [
            { text: VOICE_MESSAGE_PROMPT },
            { inlineData: { mimeType: audio.mimeType, data: audio.data } },
        ],
        context,
        history
    );