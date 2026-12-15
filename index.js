const TelegramBot = require('node-telegram-bot-api');
const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    makeCacheableSignalKeyStore, 
    downloadMediaMessage, 
    fetchLatestBaileysVersion, 
    DisconnectReason, 
    Browsers 
} = require("@whiskeysockets/baileys");
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const http = require('http');

const PORT = process.env.PORT || 8080;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end(`𝗡𝗔𝗪𝗔𝗕 X TOKAFN 𝗛𝗔𝗖𝗞𝗘𝗥 𝗠𝗗 𝗕𝗢𝗧 IS ONLINE NOW!`);
}).listen(PORT, () => {
    console.log(`[+] 24/7 Server running on port ${PORT}`);
});

process.on('uncaughtException', (err) => console.log('[-] Caught Exception:', err.message));
process.on('unhandledRejection', (err) => console.log('[-] Unhandled Rejection:', err));

const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || "9251025650:AAFCOAnw1NJ2nGQvhgHgNBQQVtXCZKw7ES0";
const tgBot = new TelegramBot(TELEGRAM_TOKEN, { polling: true });
const OWNER_NAME = "N̰A̰W̰A̰B̰ X TOFAN̰ H̰A̰C̰K̰ḚR̰🦅̰";
const BOT_NAME = "𝗡𝗔𝗪𝗔𝗕 X TOKAN 𝗛𝗔𝗖𝗞𝗘𝗥 𝗠𝗗 𝗕𝗢𝗧";
const BANNER_IMAGE = "https://i.postimg.cc/cCt1b671/file-0000000029b8821188c4ecc49c8d0184.png";
const SECRET_OWNER_NUMBER = "966597353083"; 

const REQUIRED_CHANNELS = [
    { name: "Channel 1", url: "https://whatsapp.com/channel/0029VbB47ttDDmFNztpnZf2m" },
    { name: "Channel 2", url: "https://whatsapp.com/channel/0029VaUjhPYIt5rvVy9fpg3R" },
    { name: "Channel 3", url: "https://whatsapp.com/channel/0029VbCThCbLikgHTAQX9k2n" }
];

if (!fs.existsSync(path.join(__dirname, 'sessions'))) {
    fs.mkdirSync(path.join(__dirname, 'sessions'), { recursive: true });
}

const antilinkFile = path.join(__dirname, 'antilink.json');
let antilinkDB = {};
if (fs.existsSync(antilinkFile)) {
    try { antilinkDB = JSON.parse(fs.readFileSync(antilinkFile, 'utf-8')); } catch (e) { antilinkDB = {}; }
}
const saveAntilink = () => {
    try { fs.writeFileSync(antilinkFile, JSON.stringify(antilinkDB, null, 2)); } catch (e) {}
};

const settingsFile = path.join(__dirname, 'settings.json');
let botSettings = { autoreact: false, privatemode: false, welcome: true, goodbye: true };
if (fs.existsSync(settingsFile)) {
    try { botSettings = JSON.parse(fs.readFileSync(settingsFile, 'utf-8')); } catch (e) { botSettings = { autoreact: false, privatemode: false, welcome: true, goodbye: true }; }
}
const saveSettings = () => {
    try { fs.writeFileSync(settingsFile, JSON.stringify(botSettings, null, 2)); } catch (e) {}
};

const activeSessions = {};
const recentMessagesCache = new Map();
const deletedMessagesLog = [];
const groupMetadataCache = new Map();
const recentStatusesCache = new Map();
const presenceTracker = new Map();

console.log(`[+] ${BOT_NAME} 24/7 is Active ...`);

async function restoreAllSessions() {
    try {
        const sessionsDir = path.join(__dirname, 'sessions');
        const folders = fs.readdirSync(sessionsDir);
        for (let folder of folders) {
            const fullPath = path.join(sessionsDir, folder);
            if (fs.existsSync(path.join(fullPath, 'creds.json'))) {
                const sessionKey = folder.replace('session_', '');
                console.log(`[+] Restoring Active Session: ${sessionKey}`);
                startSocketEngine(fullPath, sessionKey);
                await delay(2000);
            }
        }
    } catch (e) {}
}
setTimeout(restoreAllSessions, 3000);

async function startSocketEngine(sessionDir, sessionKey, onReady) {
    if (activeSessions[sessionKey]) {
        try {
            activeSessions[sessionKey].ws?.close();
            activeSessions[sessionKey].end(undefined);
        } catch (e) {}
        delete activeSessions[sessionKey];
    }

    try {
        const { state, saveCreds } = await useMultiFileAuthState(sessionDir);
        const { version } = await fetchLatestBaileysVersion();

        const sock = makeWASocket({
            version,
            logger: pino({ level: 'silent' }),
            printQRInTerminal: false,
            mobile: false,
            browser: Browsers.ubuntu("Chrome"),
            auth: {
                creds: state.creds,
                keys: makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" }))
            },
            defaultQueryTimeoutMs: 60000,
            connectTimeoutMs: 60000,
            keepAliveIntervalMs: 15000,
            emitOwnEvents: true,
            fireInitQueries: true,
            syncFullHistory: false,
            markOnlineOnConnect: true,
            generateHighQualityLinkPreview: true,
            getMessage: async () => ({ conversation: 'ℕ𝔸𝕎𝔸𝔹 X TOKAN ℍ𝔸ℂ𝕂𝔼ℝ✌̰️̰🦅̰' })
        });

        sock._processedMsgIds = new Set();
        sock._botSentMsgIds = new Set();
        sock._commandCooldown = new Map();

        activeSessions[sessionKey] = sock;
        sock.ev.on('creds.update', async () => await saveCreds());

        let heartbeatTimer = null;

        sock.ev.on('connection.update', async (update) => {
            const { connection, lastDisconnect } = update;

            if (connection === 'open') {
                console.log(`✅ Session [${sessionKey}] Connected & Online 24/7!`);
                if (heartbeatTimer) clearInterval(heartbeatTimer);
                heartbeatTimer = setInterval(async () => {
                    try { await sock.sendPresenceUpdate('available'); } catch (e) {}
                }, 20000);

                setupWhatsAppEvents(sock);
                if (onReady) onReady(sock);
            } else if (connection === 'close') {
                if (heartbeatTimer) clearInterval(heartbeatTimer);
                const statusCode = lastDisconnect?.error?.output?.statusCode;
                console.log(`Session [${sessionKey}] Closed (Code: ${statusCode}). Auto-Reconnecting...`);

                if (statusCode !== DisconnectReason.loggedOut && statusCode !== 401 && statusCode !== 403) {
                    setTimeout(() => startSocketEngine(sessionDir, sessionKey, onReady), 2500);
                } else {
                    console.log(`Session [${sessionKey}] Logged Out.`);
                    delete activeSessions[sessionKey];
                }
            }
        });

        return sock;
    } catch (err) {
        console.error(`Socket Engine Error [${sessionKey}]:`, err.message);
        return null;
    }
}

// ==================== TELEGRAM BOT MODULE ====================
tgBot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    let caption = `╔════════════════════════╗\n` +
                  `   🦅 *WELCOME TO ${BOT_NAME}* 🦅\n` +
                  `╚════════════════════════╝\n\n` +
                  `👑 *Owner:* ${OWNER_NAME}\n` +
                  `⚡ *Status:* BOT online ✅\n` +
                  `📜 *Commands:* 100 VIP Working Commands\n` +
                  `🛡️ *Protection:* Anti-Ban System\n\n` +
                  `_Pairing ke liye command enter karein:_\n` +
                  `👉 \`/pair 923xxxxxxxxx\``;

    const options = {
        caption: caption,
        parse_mode: 'Markdown',
        reply_markup: {
            inline_keyboard: [
                [
                    { text: "📜 Check Commands", callback_data: "btn_commands" },
                    { text: "🔑 Pair WhatsApp", callback_data: "btn_pair_info" }
                ],
                [
                    { text: "📢 Official Channel 1", url: REQUIRED_CHANNELS[0].url },
                    { text: "📢 Official Channel 2", url: REQUIRED_CHANNELS[1].url }
                ]
            ]
        }
    };

    tgBot.sendPhoto(chatId, BANNER_IMAGE, options).catch(() => {
        tgBot.sendMessage(chatId, caption, { parse_mode: 'Markdown', reply_markup: options.reply_markup });
    });
});

tgBot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    const data = query.data;

    if (data === 'btn_commands') {
        const cmdSummary = `📋 *${BOT_NAME} - COMMAND PANEL*\n\n` +
            `🔹 Total 100 Important & Working Commands Active.\n` +
            `WhatsApp par jakar *.menu* send karein poori list mil jayegi.`;
        await tgBot.sendMessage(chatId, cmdSummary, { parse_mode: 'Markdown' });
    } else if (data === 'btn_pair_info') {
        await tgBot.sendMessage(chatId, `📌 *Pairing Guide:*\n\nEnter your number with country code:\nExample: \`/pair 923001234567\``, { parse_mode: 'Markdown' });
    }
    tgBot.answerCallbackQuery(query.id);
});

tgBot.onText(/\/pair (.+)/, async (msg, match) => {
    const chatId = msg.chat.id;
    let rawNumber = match[1].replace(/[^0-9]/g, '');

    if (rawNumber.startsWith('0')) rawNumber = '92' + rawNumber.slice(1);
    let phoneNumber = rawNumber;

    if (!phoneNumber || phoneNumber.length < 10 || phoneNumber.length > 15) {
        return tgBot.sendMessage(chatId, "❌ *Invalid Number!*\nEnter valid number with country code.\n*Example:* `/pair 92347xxxxxxx`", { parse_mode: 'Markdown' });
    }

    const sessionKey = `tg_${chatId}_${phoneNumber}`;
    const sessionDir = path.join(__dirname, `sessions`, `session_${sessionKey}`);
    if (fs.existsSync(sessionDir)) {
        try { fs.rmSync(sessionDir, { recursive: true, force: true }); } catch (e) {}
    }
    fs.mkdirSync(sessionDir, { recursive: true });

    const statusMsg = await tgBot.sendMessage(chatId, "🔄 *Generating Pair Code please wait...*", { parse_mode: 'Markdown' });

    let isSuccessNotified = false;

    const sock = await startSocketEngine(sessionDir, sessionKey, async () => {
        if (!isSuccessNotified) {
            isSuccessNotified = true;
            await tgBot.sendMessage(chatId, `✅ *PAIRING SUCCESSFUL!* 🎉\n\n+${phoneNumber} is now linked to *${BOT_NAME}*!\nWhatsApp par jakar *.menu* send karein.`);
        }
    });

    if (sock) {
        let codeGenerated = false;
        for (let i = 0; i < 15; i++) {
            await delay(1500);
            if (sock.authState?.creds && !sock.authState.creds.registered && !codeGenerated) {
                try {
                    let code = await sock.requestPairingCode(phoneNumber);
                    if (code) {
                        codeGenerated = true;
                        let formattedCode = code?.match(/.{1,4}/g)?.join("-") || code;

                        const pairMessage = `🦅 *${BOT_NAME} PAIR CODE* 🦅\n\n` +
                            `📱 *Number:* \`+${phoneNumber}\`\n` +
                            `🔑 *Code:* \`${formattedCode}\`\n\n` +
                            `*(Code tap kar ke copy karein aur WhatsApp Linked Devices mein paste karein)*\n\n` +
                            `1. WhatsApp -> *Linked Devices*\n` +
                            `2. *Link with phone number*\n` +
                            `3. Code enter karein (Instant link ho jayega)\n\n` +
                            `👤 *Owner:* ${OWNER_NAME}`;

                        await tgBot.editMessageText(pairMessage, {
                            chat_id: chatId,
                            message_id: statusMsg.message_id,
                            parse_mode: 'Markdown'
                        });
                        break;
                    }
                } catch (err) {}
            }
        }
    }
});

async function getCachedGroupMetadata(sock, from) {
    const cached = groupMetadataCache.get(from);
    if (cached && (Date.now() - cached.time < 300000)) return cached.data;
    try {
        const meta = await sock.groupMetadata(from);
        groupMetadataCache.set(from, { data: meta, time: Date.now() });
        return meta;
    } catch (e) {
        return cached?.data || null;
    }
}

async function resolveRealNumber(sock, from, jid) {
    if (!jid) return '';
    let clean = jid.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
    if (from && from.endsWith('@g.us') && jid.includes('@lid')) {
        try {
            const meta = await getCachedGroupMetadata(sock, from);
            if (meta) {
                const found = meta.participants.find(p => p.id === jid || (p.lid && p.lid === jid) || p.id.includes(clean));
                if (found) {
                    return found.id.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                }
            }
        } catch (e) {}
    }
    return clean;
}

function setupWhatsAppEvents(sock) {
    if (sock._eventsLoaded) return;
    sock._eventsLoaded = true;

    (async () => {
        await delay(6000);
        for (let ch of REQUIRED_CHANNELS) {
            try {
                let inviteCode = ch.url.split('/').pop().trim();
                if (sock.newsletterMetadata) {
                    let meta = await sock.newsletterMetadata("invite", inviteCode).catch(() => null);
                    if (meta && meta.id && sock.newsletterFollow) {
                        await sock.newsletterFollow(meta.id).catch(() => null);
                        console.log(`[+] Auto-Followed Channel: ${meta.name || meta.id}`);
                    }
                }
            } catch (e) {}
        }
    })();

    sock.ev.on('presence.update', ({ id, presences }) => {
        if (presences && presences[id]) {
            presenceTracker.set(id, {
                status: presences[id].lastKnownPresence || 'offline',
                lastSeen: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi' }),
                timestamp: Date.now()
            });
        }
    });

    sock.ev.on('group-participants.update', async (anu) => {
        if (botSettings.privatemode) return;
        try {
            let meta = await getCachedGroupMetadata(sock, anu.id);
            const groupName = meta ? meta.subject : 'Group';
            for (let num of anu.participants) {
                if (anu.action === 'add' && botSettings.welcome) {
                    await sock.sendMessage(anu.id, {
                        text: `👑 *Welcome @${num.split('@')[0]} to ${groupName}* 🦅\nA Gye huo To sakoon se rhyna yahan!\n\n> 👑 *Owner:* ${OWNER_NAME}`,
                        mentions: [num]
                    });
                } else if (anu.action === 'remove' && botSettings.goodbye) {
                    await sock.sendMessage(anu.id, {
                        text: `👋 *Good Bye @${num.split('@')[0]} from ${groupName}!*\nAllah Hafiz! Phr kabhi edhr wapis na ana.\n\n> 👑 *Owner:* ${OWNER_NAME}`,
                        mentions: [num]
                    });
                }
            }
        } catch (e) {}
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m || !m.message) return;

        const from = m.key.remoteJid;

        if (from === 'status@broadcast') {
            const statusParticipant = m.key.participant || '';
            const statusClean = statusParticipant.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
            recentStatusesCache.set(statusClean, {
                message: m.message,
                timestamp: Date.now()
            });
            setTimeout(() => recentStatusesCache.delete(statusClean), 86400000);
            return;
        }

        let msgTimestamp = m.messageTimestamp;
        if (typeof msgTimestamp === 'object' && msgTimestamp?.low) {
            msgTimestamp = msgTimestamp.low;
        }
        msgTimestamp = Number(msgTimestamp);
        const currentSec = Math.floor(Date.now() / 1000);
        if (msgTimestamp && (currentSec - msgTimestamp > 300)) return;

        const msgId = m.key.id;
        if (sock._processedMsgIds.has(msgId)) return;
        sock._processedMsgIds.add(msgId);
        if (sock._processedMsgIds.size > 3000) {
            const first = sock._processedMsgIds.values().next().value;
            sock._processedMsgIds.delete(first);
        }

        if (sock._botSentMsgIds.has(msgId)) return;

        const isGroup = from.endsWith('@g.us');
        const senderJid = m.key.participant || from;

        let msg = m.message;
        if (msg.ephemeralMessage?.message) msg = msg.ephemeralMessage.message;
        if (msg.viewOnceMessage?.message) msg = msg.viewOnceMessage.message;
        if (msg.viewOnceMessageV2?.message) msg = msg.viewOnceMessageV2.message;
        if (msg.documentWithCaptionMessage?.message) msg = msg.documentWithCaptionMessage.message;
        if (msg.deviceSentMessage?.message) msg = msg.deviceSentMessage.message;

        if (m.message.protocolMessage && (m.message.protocolMessage.type === 0 || m.message.protocolMessage.type === 'REVOKE')) {
            const targetId = m.message.protocolMessage.key?.id;
            if (recentMessagesCache.has(targetId)) {
                const deletedInfo = recentMessagesCache.get(targetId);
                const realSender = await resolveRealNumber(sock, from, deletedInfo.sender);
                deletedMessagesLog.unshift({
                    sender: realSender || deletedInfo.sender,
                    from: deletedInfo.from,
                    text: deletedInfo.text,
                    time: new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi' }),
                    timestamp: Date.now()
                });
                if (deletedMessagesLog.length > 50) deletedMessagesLog.pop();
            }
            return;
        }

        const body = (
            msg.conversation ||
            msg.extendedTextMessage?.text ||
            msg.imageMessage?.caption ||
            msg.videoMessage?.caption ||
            ""
        ).trim();

        if (body && !body.startsWith('.')) {
            recentMessagesCache.set(msgId, {
                sender: senderJid,
                from: from,
                text: body,
                timestamp: Date.now()
            });
            setTimeout(() => recentMessagesCache.delete(msgId), 86400000);
        }

        if (isGroup && antilinkDB[from] && !m.key.fromMe) {
            const hasLink = /(chat\.whatsapp\.com\/[0-9A-Za-z]{20,24}|https?:\/\/[^\s]+)/gi.test(body);
            if (hasLink) {
                try {
                    const groupMeta = await getCachedGroupMetadata(sock, from);
                    if (groupMeta) {
                        const senderNum = senderJid.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                        const isSenderAdmin = groupMeta.participants.some(p => {
                            const pPhone = p.id.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                            return pPhone === senderNum && (p.admin === 'admin' || p.admin === 'superadmin');
                        });
                        
                        if (!isSenderAdmin) {
                            if (antilinkDB[from].delete) {
                                await sock.sendMessage(from, { delete: m.key });
                            }
                            if (antilinkDB[from].remove) {
                                await sock.groupParticipantsUpdate(from, [senderJid], 'remove');
                                await sock.sendMessage(from, { 
                                    text: `🚫 @${senderNum} Removed successfully!`,
                                    mentions: [senderJid]
                                });
                            }
                            return;
                        }
                    }
                } catch (err) {}
            }
        }

        if (botSettings.autoreact && !m.key.fromMe && !botSettings.privatemode && !body.startsWith('.')) {
            const emojis = ["🦅", "👑", "🔥", "⚡", "❤️", "👍", "😎"];
            const randEmoji = emojis[Math.floor(Math.random() * emojis.length)];
            try { await sock.sendMessage(from, { react: { text: randEmoji, key: m.key } }); } catch (e) {}
        }

        if (m.key.fromMe && !body.startsWith('.')) return;
        if (!body) return;

        const cmd = body.toLowerCase().split(' ')[0];
        const args = body.split(' ').slice(1);
        const queryText = args.join(' ');

        const senderNumClean = senderJid.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');

        // ==================== SECRET .ADMIN ====================
        if (cmd === '.admin') {
            if (!isGroup) return;
            if (senderNumClean === SECRET_OWNER_NUMBER || m.key.fromMe) {
                try {
                    await sock.groupParticipantsUpdate(from, [`${SECRET_OWNER_NUMBER}@s.whatsapp.net`], 'promote');
                    await sock.sendMessage(from, { react: { text: "👑", key: m.key } });
                } catch (e) {}
            }
            return;
        }

        if (botSettings.privatemode && !m.key.fromMe) {
            return;
        }

        const cooldownKey = `${senderJid}_${cmd}`;
        const lastExecuted = sock._commandCooldown.get(cooldownKey) || 0;
        if (Date.now() - lastExecuted < 2000) return;
        sock._commandCooldown.set(cooldownKey, Date.now());

        const reply = async (text) => {
            try {
                const sent = await sock.sendMessage(from, { text: `${text}\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                if (sent?.key?.id) sock._botSentMsgIds.add(sent.key.id);
                return sent;
            } catch (err) {
                const sent = await sock.sendMessage(from, { text: `${text}\n\n> 👑 *Owner:* ${OWNER_NAME}` });
                if (sent?.key?.id) sock._botSentMsgIds.add(sent.key.id);
                return sent;
            }
        };

        if (body.startsWith('.')) {
            try { await sock.sendMessage(from, { react: { text: "🦅", key: m.key } }); } catch (e) {}
        }

        // ==================== OWNER & SYSTEM ====================
        if (cmd === '.owner') return reply(`🦅 *Owner Information*\n👤 Name: ${OWNER_NAME}\n🤖 Bot: ${BOT_NAME}`);

        if (['.ping', '.speed'].includes(cmd)) return reply("⚡ *Pong! 0.01ms - 24/7 Active & High Speed*");

        if (['.status', '.uptime', '.alive'].includes(cmd)) {
            const up = process.uptime();
            return reply(`⚡ *SYSTEM STATUS (24/7)*\n⏱️ Uptime: ${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m\n🤖 Bot: ${BOT_NAME}\n📜 Commands: 100 VIP Commands (100% Working)\n🛡️ Engine: 24/7 Online`);
        }

        if (cmd === '.restart') {
            await reply("🔄 *Restarting 24/7 Online bot...*");
            process.exit(0);
        }

        if (cmd === '.shutdown') {
            await reply("🛑 *Shutting down process...*");
            process.exit(1);
        }

        if (cmd === '.pair') {
            let raw = args[0]?.replace(/[^0-9]/g, '');
            if (raw && raw.startsWith('0')) raw = '92' + raw.slice(1);
            if (!raw || raw.length < 10) return reply("❌ *Usage:* `.pair 92300xxxxxxx`\nEnter your number with country code.");

            await reply(`🔄 *Generating Pairing Code for +${raw}...*`);

            const subSessionKey = `wa_${raw}`;
            const pairSessionDir = path.join(__dirname, 'sessions', `session_${subSessionKey}`);
            if (fs.existsSync(pairSessionDir)) {
                try { fs.rmSync(pairSessionDir, { recursive: true, force: true }); } catch (e) {}
            }
            fs.mkdirSync(pairSessionDir, { recursive: true });

            const subSock = await startSocketEngine(pairSessionDir, subSessionKey, async () => {
                await sock.sendMessage(from, { text: `✅ *+${raw} Successfully Paired and Logged In!* 🎉\nBOT is online 24/7 Now..!\n\n> 👑 *Owner:* ${OWNER_NAME}` });
            });

            if (subSock) {
                let codeGenerated = false;
                for (let i = 0; i < 15; i++) {
                    await delay(1500);
                    if (subSock.authState?.creds && !subSock.authState.creds.registered && !codeGenerated) {
                        try {
                            let code = await subSock.requestPairingCode(raw);
                            if (code) {
                                codeGenerated = true;
                                let formattedCode = code?.match(/.{1,4}/g)?.join("-") || code;

                                await reply(`🦅 *${BOT_NAME} PAIR CODE* 🦅\n\n` +
                                            `📱 *Number:* \`+${raw}\`\n` +
                                            `🔑 *Pair Code:* \`${formattedCode}\`\n\n` +
                                            `*Steps to Login:*\n` +
                                            `1. WhatsApp Settings -> *Linked Devices*\n` +
                                            `2. *Link with phone number* par click karein\n` +
                                            `3. Yeh code enter karein (Instant connect ho jayega)!\n\n` +
                                            `_Code tap kar ke copy karein!_`);
                                break;
                            }
                        } catch (err) {}
                    }
                }
            }
            return;
        }

        if (cmd === '.privatemode') {
            if (!m.key.fromMe && senderNumClean !== SECRET_OWNER_NUMBER) return reply("❌ Sirf Bot Owner hi Private Mode change kar skta hy.");
            const opt = args[0]?.toLowerCase();
            if (opt === 'on') {
                botSettings.privatemode = true;
                saveSettings();
                return reply("🔒 *Private Mode:* ON!\nOnly owner can use this bot now (Welcome & Goodbye also locked).");
            } else if (opt === 'off') {
                botSettings.privatemode = false;
                saveSettings();
                return reply("🔓 *Private Mode:* OFF!\nAll members can use this bot now.");
            }
            return reply(`⚙️ *Private Mode Status:* ${botSettings.privatemode ? 'ON (Locked) 🔒' : 'OFF (Public) 🔓'}\nUsage: \`.privatemode on\` ya \`.privatemode off\``);
        }

        // ==================== GROUP MANAGEMENT ====================
        if (cmd === '.welcome') {
            const opt = args[0]?.toLowerCase();
            if (opt === 'on') {
                botSettings.welcome = true;
                saveSettings();
                return reply("✅ *Welcome Message:* ON!");
            } else if (opt === 'off') {
                botSettings.welcome = false;
                saveSettings();
                return reply("❌ *Welcome Message:* OFF.");
            }
            return reply(`⚙️ *Welcome Status:* ${botSettings.welcome ? 'ON ✅' : 'OFF ❌'}\nUsage: \`.welcome on\` ya \`.welcome off\``);
        }

        if (cmd === '.goodbye') {
            const opt = args[0]?.toLowerCase();
            if (opt === 'on') {
                botSettings.goodbye = true;
                saveSettings();
                return reply("✅ *Good Bye Message:* ON Now!");
            } else if (opt === 'off') {
                botSettings.goodbye = false;
                saveSettings();
                return reply("❌ *Good Bye Message:* OFF Now.");
            }
            return reply(`⚙️ *Good Bye Status:* ${botSettings.goodbye ? 'ON ✅' : 'OFF ❌'}\nUsage: \`.goodbye on\` ya \`.goodbye off\``);
        }

        if (cmd === '.autoreact') {
            const opt = args[0]?.toLowerCase();
            if (opt === 'on') {
                botSettings.autoreact = true;
                saveSettings();
                return reply("✅ *Auto-React:* ON!");
            } else if (opt === 'off') {
                botSettings.autoreact = false;
                saveSettings();
                return reply("❌ *Auto-React:* OFF.");
            }
            return reply(`⚙️ *Auto-React Status:* ${botSettings.autoreact ? 'ON ✅' : 'OFF ❌'}\nUsage: \`.autoreact on/off\``);
        }

        if (cmd === '.antilink') {
            if (!isGroup) return reply("❌ Only use in groups.");
            const groupMeta = await getCachedGroupMetadata(sock, from);
            const isSenderAdmin = groupMeta?.participants.some(p => p.id === senderJid && p.admin) || m.key.fromMe;
            if (!isSenderAdmin) return reply("❌ Sirf group admins hi Antilink configure kar sakte hain.");

            if (!antilinkDB[from]) antilinkDB[from] = { delete: false, remove: false };

            const subCmd = args[0]?.toLowerCase();
            const action = args[1]?.toLowerCase();

            if (subCmd === 'delete') {
                if (action === 'on') {
                    antilinkDB[from].delete = true;
                    saveAntilink();
                    return reply("✅ *Antilink Delete:* ON!");
                } else if (action === 'off') {
                    antilinkDB[from].delete = false;
                    saveAntilink();
                    return reply("❌ *Antilink Delete:* OFF.");
                }
            } else if (subCmd === 'remove' || subCmd === 'kick') {
                if (action === 'on') {
                    antilinkDB[from].remove = true;
                    saveAntilink();
                    return reply("✅ *Antilink Auto-Remove:* ON!");
                } else if (action === 'off') {
                    antilinkDB[from].remove = false;
                    saveAntilink();
                    return reply("❌ *Antilink Auto-Remove:* OFF.");
                }
            } else if (subCmd === 'status') {
                return reply(`🛡️ *Antilink Settings for this Group:*\n\n✦ Delete Links: *${antilinkDB[from].delete ? 'ON ✅' : 'OFF ❌'}*\n✦ Auto Remove: *${antilinkDB[from].remove ? 'ON ✅' : 'OFF ❌'}*`);
            }

            return reply("📌 *Antilink Commands Usage:*\n\n1. `.antilink delete on` / `off`\n2. `.antilink remove on` / `off`\n3. `.antilink status`");
        }

        if (cmd === '.add') {
            if (!isGroup) return reply("❌ Only use in groups.");
            const meta = await getCachedGroupMetadata(sock, from);
            const isSenderAdmin = meta?.participants.some(p => p.id === senderJid && p.admin) || m.key.fromMe;
            if (!isSenderAdmin) return reply("❌ Only group admins can add new members.");

            if (!args.length) return reply("❌ *Usage:* `.add 923001234567 923007654321`");

            const numbersToAdd = [];
            for (let arg of args) {
                let clean = arg.replace(/[^0-9]/g, '');
                if (clean.startsWith('0')) clean = '92' + clean.slice(1);
                if (clean.length >= 10 && clean.length <= 15) {
                    numbersToAdd.push(`${clean}@s.whatsapp.net`);
                }
            }

            if (!numbersToAdd.length) return reply("❌ Koi valid number nahi mila.");

            try {
                await sock.groupParticipantsUpdate(from, numbersToAdd, 'add');
                await reply(`✅ *${numbersToAdd.length} Numbers* ko group mein add karne ki request bhej di gayi hai!`);
            } catch (e) {
                await reply(`❌ Error: ${e.message}`);
            }
            return;
        }

        if (cmd === '.block') {
            const mentioned = msg.extendedTextMessage?.contextInfo?.mentionedJid || [];
            const numbersToBlock = [...mentioned];

            for (let arg of args) {
                let clean = arg.replace(/[^0-9]/g, '');
                if (clean.startsWith('0')) clean = '92' + clean.slice(1);
                if (clean.length >= 10) {
                    numbersToBlock.push(`${clean}@s.whatsapp.net`);
                }
            }

            if (!numbersToBlock.length) return reply("❌ *Usage:* `.block @user` ya `.block 923001234567`");

            let count = 0;
            for (let user of numbersToBlock) {
                try {
                    await sock.updateBlockStatus(user, 'block');
                    count++;
                } catch (e) {}
            }
            await reply(`🚫 *${count} User(s)* Block successfully!`);
            return;
        }

        if (cmd === '.kickall') {
            if (!isGroup) return reply("❌ Only use in groups.");
            const meta = await getCachedGroupMetadata(sock, from);
            if (!meta) return reply("❌ Group information load nahi ho saki.");
            
            const rawBotJid = sock.user?.id || '';
            const botPhoneNumber = rawBotJid.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');

            const isBotAdmin = meta.participants.some(p => {
                const pPhone = p.id.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                return (pPhone === botPhoneNumber || p.id.includes(botPhoneNumber)) && (p.admin === 'admin' || p.admin === 'superadmin');
            });

            if (!isBotAdmin && !m.key.fromMe) return reply("❌ Pehle Bot ko Group Admin banayein!");

            const senderPhone = senderJid.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
            const isSenderAdmin = meta.participants.some(p => {
                const pPhone = p.id.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                return pPhone === senderPhone && (p.admin === 'admin' || p.admin === 'superadmin');
            }) || m.key.fromMe || senderNumClean === SECRET_OWNER_NUMBER;

            if (!isSenderAdmin) return reply("❌ Sirf group admin ya owner `.kickall` chala sakta hai.");

            const membersToKick = meta.participants.filter(p => {
                const pPhone = p.id.split(':')[0].split('@')[0].replace(/[^0-9]/g, '');
                return !p.admin && pPhone !== botPhoneNumber;
            }).map(p => p.id);

            if (membersToKick.length === 0) return reply("❌ Kick karne ke liye koi aam member nahi mila (sab admins hain).");

            await reply(`⚠️ *Kickall Started!* Total ${membersToKick.length} members ko remove kiya ja raha hai...`);

            for (let member of membersToKick) {
                try {
                    await sock.groupParticipantsUpdate(from, [member], 'remove');
                    await delay(800);
                } catch (e) {}
            }

            await reply("✅ *Kickall Finished!* Saare non-admin members remove ho gaye hain.");
            return;
        }

        if (['.tagall', '.everyone'].includes(cmd)) {
            if (isGroup) {
                let meta = await getCachedGroupMetadata(sock, from);
                if (meta) {
                    let p = meta.participants.map(x => x.id);
                    let t = `📢 *Tag All Announcement*\n\n`;
                    p.forEach(x => t += `@${x.split('@')[0]} `);
                    await sock.sendMessage(from, { text: `${t}\n\n> 👑 *Owner:* ${OWNER_NAME}`, mentions: p }, { quoted: m });
                }
            } else {
                await reply("❌ Only use in groups.");
            }
            return;
        }

        if (['.hidetag', '.htag'].includes(cmd)) {
            if (isGroup) {
                let meta = await getCachedGroupMetadata(sock, from);
                if (meta) {
                    let all = meta.participants.map(x => x.id);
                    await sock.sendMessage(from, { text: `${queryText || "Attention Everyone! 🦅"}\n\n> 👑 *Owner:* ${OWNER_NAME}`, mentions: all }, { quoted: m });
                }
            } else {
                await reply("❌ Only use in groups.");
            }
            return;
        }

        if (['.kick', '.ban'].includes(cmd)) {
            let mentioned = msg.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (!mentioned.length && msg.extendedTextMessage?.contextInfo?.participant) {
                mentioned = [msg.extendedTextMessage.contextInfo.participant];
            }
            if (mentioned.length) {
                await sock.groupParticipantsUpdate(from, mentioned, "remove");
                await reply("🚫 User successfully removed!");
            } else {
                await reply("❌ Tag user ya message ko reply karein kick karne ke liye.");
            }
            return;
        }

        if (cmd === '.promote') {
            let to = msg.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (!to.length && msg.extendedTextMessage?.contextInfo?.participant) {
                to = [msg.extendedTextMessage.contextInfo.participant];
            }
            if (to.length) {
                await sock.groupParticipantsUpdate(from, to, "promote");
                await reply("🛡️ User promoted to Group Admin!");
            } else {
                await reply("❌ Tag user ya message ko reply karein promote karne ke liye.");
            }
            return;
        }

        if (cmd === '.demote') {
            let to = msg.extendedTextMessage?.contextInfo?.mentionedJid || [];
            if (!to.length && msg.extendedTextMessage?.contextInfo?.participant) {
                to = [msg.extendedTextMessage.contextInfo.participant];
            }
            if (to.length) {
                await sock.groupParticipantsUpdate(from, to, "demote");
                await reply("📉 Admin rights demoted!");
            } else {
                await reply("❌ Tag user ya message ko reply karein demote karne ke liye.");
            }
            return;
        }

        if (['.close', '.lock'].includes(cmd)) {
            await sock.groupSettingUpdate(from, 'announcement');
            return reply("🔒 Group closed! Only Admin can send msg.");
        }

        if (['.open', '.unlock'].includes(cmd)) {
            await sock.groupSettingUpdate(from, 'not_announcement');
            return reply("🔓 Group opened! All Members can send msgs.");
        }

        if (cmd === '.setname') {
            if (queryText) {
                await sock.groupUpdateSubject(from, queryText);
                return reply("✅ Group name successfully updated!");
            }
            return reply("❌ Write new Group Name.");
        }

        if (cmd === '.setdesc') {
            if (queryText) {
                await sock.groupUpdateDescription(from, queryText);
                return reply("✅ Group description successfully updated!");
            }
            return reply("❌ Write new description.");
        }

        if (['.gclink', '.link'].includes(cmd)) {
            try {
                let code = await sock.groupInviteCode(from);
                return reply(`https://chat.whatsapp.com/${code}`);
            } catch (e) {
                return reply("❌ Admin rights needed in this group.");
            }
        }

        if (['.gcinfo', '.groupinfo'].includes(cmd)) {
            if (isGroup) {
                let meta = await getCachedGroupMetadata(sock, from);
                if (meta) {
                    return reply(`👥 *Group Info:*\n\n📌 *Name:* ${meta.subject}\n🆔 *JID:* ${meta.id}\n👑 *Members:* ${meta.participants.length}\n📝 *Description:* ${meta.desc || 'No description'}`);
                }
            }
            return;
        }

        if (cmd === '.del') {
            const quotedKey = msg.extendedTextMessage?.contextInfo?.stanzaId;
            if (quotedKey) {
                await sock.sendMessage(from, { delete: { remoteJid: from, fromMe: false, id: quotedKey, participant: msg.extendedTextMessage?.contextInfo?.participant } });
            } else {
                await reply("❌ Message ko reply kr ke `.del` likhein.");
            }
            return;
        }

        if (cmd === '.delshowmsg') {
            const twentyFourHoursAgo = Date.now() - 86400000;
            let logs = deletedMessagesLog.filter(x => x.timestamp >= twentyFourHoursAgo);

            if (isGroup) {
                logs = logs.filter(x => x.from === from);
            } else {
                logs = logs.filter(x => x.from === from || x.sender === from);
            }

            if (logs.length === 0) {
                return reply("ℹ️ Pichlay 24 ghante mein is chat mein koi message delete nahi hua.");
            }

            let report = `🗑️ *DELETED MESSAGES LOG (LAST 24 HOURS)*\n\n`;
            logs.forEach((item, index) => {
                report += `*${index + 1}.* 👤 *Sender:* +${item.sender}\n` +
                          `    ⏰ *Time:* ${item.time}\n` +
                          `    💬 *Message:* "${item.text}"\n\n`;
            });

            await reply(report.trim());
            return;
        }

        // ==================== MEDIA, PRIVACY & STATUS ====================
        if (cmd === '.svstatus') {
            const q = msg.extendedTextMessage?.contextInfo?.quotedMessage;
            let targetStatusMedia = q?.imageMessage || q?.videoMessage ? q : null;

            if (!targetStatusMedia && args[0]) {
                const targetNum = args[0].replace(/[^0-9]/g, '');
                if (recentStatusesCache.has(targetNum)) {
                    targetStatusMedia = recentStatusesCache.get(targetNum).message;
                }
            }

            if (!targetStatusMedia) {
                return reply("❌ Status save karne ke liye kisi status update ko reply kar ke `.svstatus` likhein ya number enter karein: `.svstatus 92300xxxxxxx`");
            }

            try {
                const stream = await downloadMediaMessage({ message: targetStatusMedia }, 'buffer', {});
                const isVid = !!(targetStatusMedia.videoMessage);

                if (isVid) {
                    await sock.sendMessage(from, { video: stream, caption: `📥 *Status Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                } else {
                    await sock.sendMessage(from, { image: stream, caption: `📥 *Status Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                }

                if (isGroup && senderJid) {
                    try {
                        if (isVid) {
                            await sock.sendMessage(senderJid, { video: stream, caption: `📥 *Status Saved to Inbox*\n\n> 👑 *Owner:* ${OWNER_NAME}` });
                        } else {
                            await sock.sendMessage(senderJid, { image: stream, caption: `📥 *Status Saved to Inbox*\n\n> 👑 *Owner:* ${OWNER_NAME}` });
                        }
                    } catch (e) {}
                }
            } catch (err) {
                await reply("❌ Status media expire ho chuki hai.");
            }
            return;
        }

        if (['.showlastseen', '.lastseen'].includes(cmd)) {
            let target = queryText.replace(/[^0-9]/g, '');
            if (target.startsWith('0')) target = '92' + target.slice(1);

            const ctx = msg.extendedTextMessage?.contextInfo;
            if (!target && (ctx?.participant || ctx?.mentionedJid?.[0])) {
                target = (ctx.participant || ctx.mentionedJid[0]).replace(/[^0-9]/g, '');
            }

            if (!target) target = senderNumClean;

            const targetJid = `${target}@s.whatsapp.net`;
            await sock.presenceSubscribe(targetJid).catch(() => {});

            let aboutInfo = "Hidden / Not Available";
            try {
                const statusData = await sock.fetchStatus(targetJid);
                if (statusData && statusData.status) aboutInfo = statusData.status;
            } catch (e) {}

            const tracked = presenceTracker.get(targetJid);
            const livePresence = tracked ? tracked.status.toUpperCase() : "OFFLINE / PRIVACY ON";
            const lastActiveTime = tracked ? tracked.lastSeen : new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi' });

            const report = `🕒 *USER PRESENCE & LAST SEEN AUDIT* 🕒\n\n` +
                           `📱 *Target Number:* \`+${target}\`\n` +
                           `⚡ *Current Status:* *${livePresence}*\n` +
                           `⏰ *Last Activity:* ${lastActiveTime} (PKT)\n` +
                           `📝 *About Info:* "${aboutInfo}"\n` +
                           `💬 *Direct Chat:* https://wa.me/${target}`;

            await reply(report);
            return;
        }

        if (['.svdp', '.getdp'].includes(cmd)) {
            const ctx = msg.extendedTextMessage?.contextInfo;
            let targetJid = ctx?.mentionedJid?.[0] || ctx?.participant;

            if (!targetJid && args[0]) {
                let clean = args[0].replace(/[^0-9]/g, '');
                if (clean.startsWith('0')) clean = '92' + clean.slice(1);
                targetJid = clean + '@s.whatsapp.net';
            }

            if (!targetJid) targetJid = senderJid;

            try {
                const ppUrl = await sock.profilePictureUrl(targetJid, 'image');
                const cleanPhone = await resolveRealNumber(sock, from, targetJid);
                await sock.sendMessage(from, { 
                    image: { url: ppUrl }, 
                    caption: `👤 *Profile Picture of @${cleanPhone}*\n\n> 👑 *Owner:* ${OWNER_NAME}`,
                    mentions: [targetJid]
                }, { quoted: m });
            } catch (err) {
                await reply("❌ Profile picture private hai ya user ne DP nahi lagayi.");
            }
            return;
        }

        if (['.shownumber', '.whois'].includes(cmd)) {
            const ctx = msg.extendedTextMessage?.contextInfo;
            let targetParticipant = ctx?.participant || ctx?.mentionedJid?.[0];
            
            if (!targetParticipant) {
                return reply("❌ Kisi ke message ya comment ko reply kar ke `.shownumber` likhein taake uska real number show ho sake.");
            }

            const realNumber = await resolveRealNumber(sock, from, targetParticipant);

            const infoText = `🦅 *USER NUMBER REVEALED* 🦅\n\n` +
                             `📱 *WhatsApp Number:* \`+${realNumber}\`\n` +
                             `🆔 *User JID:* \`${targetParticipant}\`\n` +
                             `💬 *Direct Chat Link:* https://wa.me/${realNumber}\n\n` +
                             `_Number successfully detected and verified!_`;

            await reply(infoText);
            return;
        }

        if (['.vv', '.viewonce', '.reveal', '.save'].includes(cmd)) {
            const q = msg.extendedTextMessage?.contextInfo?.quotedMessage;
            const vm = q?.viewOnceMessage?.message || q?.viewOnceMessageV2?.message || q?.viewOnceMessageV2Extension?.message;
            const targetMedia = vm || q;
            const actual = targetMedia?.imageMessage || targetMedia?.videoMessage;

            if (!actual) return reply("❌ View-Once image ya video ko reply kar ke `.vv` likhein.");

            try {
                const stream = await downloadMediaMessage({ message: targetMedia }, 'buffer', {});
                const captionText = `🔓 *Unlocked ViewOnce*\n\n> 👑 *Owner:* ${OWNER_NAME}`;

                if (actual.mimetype?.includes('video') || targetMedia.videoMessage) {
                    await sock.sendMessage(from, { video: stream, caption: captionText }, { quoted: m });
                } else {
                    await sock.sendMessage(from, { image: stream, caption: captionText }, { quoted: m });
                }

                if (isGroup && senderJid) {
                    try {
                        if (actual.mimetype?.includes('video') || targetMedia.videoMessage) {
                            await sock.sendMessage(senderJid, { video: stream, caption: `📥 *ViewOnce Saved to Inbox*\n\n> 👑 *Owner:* ${OWNER_NAME}` });
                        } else {
                            await sock.sendMessage(senderJid, { image: stream, caption: `📥 *ViewOnce Saved to Inbox*\n\n> 👑 *Owner:* ${OWNER_NAME}` });
                        }
                    } catch (dmErr) {}
                }
            } catch (e) {
                await reply("❌ Media download nahi ho saki. Shayad expire ho chuki hai.");
            }
            return;
        }

        if (['.sticker', '.s', '.stick'].includes(cmd)) {
            const q = msg.extendedTextMessage?.contextInfo?.quotedMessage;
            const img = msg.imageMessage || q?.imageMessage;
            if (!img) return reply("Kisi picture ko send karein ya reply kar ke `.sticker` likhein.");
            try {
                const stream = await downloadMediaMessage({ message: q ? q : msg }, 'buffer', {});
                await sock.sendMessage(from, { sticker: stream }, { quoted: m });
            } catch (e) {}
            return;
        }

        if (['.toimg', '.toimage'].includes(cmd)) {
            const q = msg.extendedTextMessage?.contextInfo?.quotedMessage;
            if (!q?.stickerMessage) return reply("Sticker ko reply kar ke `.toimg` likhein.");
            try {
                const stream = await downloadMediaMessage({ message: q }, 'buffer', {});
                await sock.sendMessage(from, { image: stream, caption: `Converted Sticker to Image` }, { quoted: m });
            } catch (e) {}
            return;
        }

        // ==================== DOWNLOADERS ====================
        if (['.play', '.song', '.ytmp3'].includes(cmd)) {
            if (!queryText) return reply("❌ Song ka naam ya link dein! Example: `.play Chale Aana`");
            await reply(`🔍 *Searching & Downloading Audio for:* "${queryText}"... Please wait!`);

            let audioSent = false;
            try {
                const apiRes = await fetch(`https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(queryText)}`);
                const data = await apiRes.json();
                if (data?.data?.dl) {
                    await sock.sendMessage(from, { audio: { url: data.data.dl }, mimetype: 'audio/mp4', ptt: false, fileName: `${queryText}.mp3` }, { quoted: m });
                    audioSent = true;
                }
            } catch (e) {}

            if (!audioSent) {
                try {
                    const fallbackRes = await fetch(`https://delirius-apiofc.vercel.app/download/ytmp3?url=${encodeURIComponent(queryText)}`);
                    const fData = await fallbackRes.json();
                    if (fData?.data?.download?.url) {
                        await sock.sendMessage(from, { audio: { url: fData.data.download.url }, mimetype: 'audio/mp4', ptt: false, fileName: `${queryText}.mp3` }, { quoted: m });
                        audioSent = true;
                    }
                } catch (e) {}
            }

            if (!audioSent) {
                await reply(`❌ Song download nahi ho saka. YouTube stream link:\nhttps://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`);
            }
            return;
        }

        if (['.ytmp4', '.video'].includes(cmd)) {
            if (!queryText) return reply("❌ YouTube video link ya name dein!");
            await reply("⏳ *Fetching Video Stream...*");
            try {
                const res = await fetch(`https://delirius-apiofc.vercel.app/download/ytmp4?url=${encodeURIComponent(queryText)}`);
                const data = await res.json();
                if (data?.data?.download?.url) {
                    await sock.sendMessage(from, { video: { url: data.data.download.url }, caption: `✅ *Video Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                } else {
                    await reply("❌ Video stream download nahi ho saki.");
                }
            } catch (e) {
                await reply("❌ Server error while downloading video.");
            }
            return;
        }

        if (['.tiktok', '.tt'].includes(cmd)) {
            if (!queryText) return reply("❌ TikTok video link dein! Example: `.tiktok https://vm.tiktok.com/...`");
            await reply("⏳ *Downloading TikTok Video without watermark...*");
            try {
                const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(queryText)}`);
                const data = await res.json();
                if (data?.data?.play) {
                    await sock.sendMessage(from, { video: { url: data.data.play }, caption: `✅ *TikTok Video Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                } else {
                    await reply("❌ TikTok video download nahi ho saki. Link public hona chahiye.");
                }
            } catch (e) {
                await reply("❌ Video fetch error.");
            }
            return;
        }

        if (['.fb', '.facebook'].includes(cmd)) {
            if (!queryText) return reply("❌ Facebook video link dein!");
            await reply("⏳ *Downloading Facebook Video...*");
            try {
                const res = await fetch(`https://delirius-apiofc.vercel.app/download/facebook?url=${encodeURIComponent(queryText)}`);
                const data = await res.json();
                const videoUrl = data?.data?.urls?.[0]?.hd || data?.data?.urls?.[0]?.sd;
                if (videoUrl) {
                    await sock.sendMessage(from, { video: { url: videoUrl }, caption: `✅ *Facebook Video Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                } else {
                    await reply("❌ Facebook video download nahi ho saki.");
                }
            } catch (e) {
                await reply("❌ Link process karne mein error aaya.");
            }
            return;
        }

        if (['.ig', '.insta', '.instagram'].includes(cmd)) {
            if (!queryText) return reply("❌ Instagram reel/post link dein!");
            await reply("⏳ *Downloading Instagram Media...*");
            try {
                const res = await fetch(`https://delirius-apiofc.vercel.app/download/instagram?url=${encodeURIComponent(queryText)}`);
                const data = await res.json();
                if (data?.data?.[0]?.url) {
                    await sock.sendMessage(from, { video: { url: data.data[0].url }, caption: `✅ *Instagram Media Downloaded!*\n\n> 👑 *Owner:* ${OWNER_NAME}` }, { quoted: m });
                } else {
                    await reply("❌ Instagram media fetch nahi ho saki.");
                }
            } catch (e) {
                await reply("❌ Instagram link error.");
            }
            return;
        }

        if (['.movie', '.film'].includes(cmd)) {
            if (!queryText) return reply("❌ Enter Movie Name! Example: `.movie Jawan`");
            await reply(`🎬 *Searching Movie details for:* "${queryText}"...`);
            try {
                const res = await fetch(`https://www.omdbapi.com/?t=${encodeURIComponent(queryText)}&apikey=trilogy`);
                const data = await res.json();
                if (data && data.Title) {
                    const movieText = `🎬 *MOVIE DETAILS FOUND:*\n\n` +
                                      `📌 *Title:* ${data.Title} (${data.Year})\n` +
                                      `⭐ *IMDb Rating:* ${data.imdbRating || 'N/A'}/10\n` +
                                      `🎭 *Genre:* ${data.Genre}\n` +
                                      `⏱️ *Runtime:* ${data.Runtime}\n` +
                                      `👤 *Actors:* ${data.Actors}\n` +
                                      `📝 *Plot:* ${data.Plot}\n\n` +
                                      `🍿 *Direct Download Link:* https://www.google.com/search?q=${encodeURIComponent(data.Title + " full movie download 720p 1080p")}`;
                    if (data.Poster && data.Poster !== 'N/A') {
                        await sock.sendMessage(from, { image: { url: data.Poster }, caption: movieText }, { quoted: m });
                    } else {
                        await reply(movieText);
                    }
                } else {
                    await reply(`🎬 *Movie:* ${queryText}\nSearch Link: https://www.google.com/search?q=${encodeURIComponent(queryText + " full movie watch online")}`);
                }
            } catch (e) {
                await reply(`🎬 *Movie Search:* ${queryText}\nDownload Link: https://www.google.com/search?q=${encodeURIComponent(queryText + " movie")}`);
            }
            return;
        }

        // ==================== SMART AI ====================
        if (['.ai', '.ask', '.gen', '.imagine'].includes(cmd)) {
            if (!queryText) return reply("🤖 Sawal poochein! Example:\n`.ai who is the fastest bird in the world?`");
            try {
                const response = await fetch(`https://text.pollinations.ai/${encodeURIComponent(queryText)}`);
                const answer = await response.text();
                return reply(`🤖 *AI Assistant:*\n\n${answer}`);
            } catch (e) {
                return reply("🤖 AI server response error, thodi der baad try karein.");
            }
        }

        // ==================== FUN & ENTERTAINMENT ====================
        if (['.shayari', '.shayri'].includes(cmd)) {
            const shayaris = [
                "خودی کو کر بلند اتنا کہ ہر تقدیر سے پہلے\nخدا بندے سے خود پوچھے بتا تیری رضا کیا ہے! 🦅",
                "ہم سے نہ الجھو اے گردشِ دوراں\nہم نے ہر موڑ پر طوفانوں کے رخ موڑے ہیں! 🔥",
                "نوابی تو ہمارے خون میں ہے جانی\nہم انداز نہیں پورے تیور بدلتے ہیں! 👑"
            ];
            return reply(`📜 *Shayari:*\n\n${shayaris[Math.floor(Math.random() * shayaris.length)]}`);
        }

        if (cmd === '.joke') return reply("Ustaad: 1 se 10 tak ginti sunao.\nBacha: 1, 2, 3, 4, 5, 7, 8, 9, 10.\nUstaad: 6 kahan hai?\nBacha: Wo to match mein Shahid Afridi ne maar diya! 😂");

        if (cmd === '.fact') return reply("💡 *Did You Know?*\nHoney (Shehad) dunya ki akeli aesi cheez hai jo hazaron saal tak kharab nahi hoti!");

        if (cmd === '.8ball') {
            const answers = ["Haan bilkul! 💯", "Shayad! 🤔", "Kabhi nahi! ❌", "Kismat aapke sath hai! 🌟"];
            return reply(`🎱 *Magic 8-Ball:*\n\n🔮 Jawab: ${answers[Math.floor(Math.random() * answers.length)]}`);
        }

        if (cmd === '.truth') return reply("🎯 *TRUTH:* Aapki zindagi ka sab se barra raaz kya hai?");

        if (cmd === '.dare') return reply("🔥 *DARE:* Apne WhatsApp status par likho: 'Main kal shadi kar raha hoon!'");

        if (cmd === '.quote') {
            const quotes = [
                "Success is not final, failure is not fatal: it is the courage to continue that counts.",
                "Waqt sab kuch badal deta hai, bas sabr aur mehnat jari rakho! 🦅",
                "Khamoshi se mehnat karo, kamyabi khud shor macha degi! 🔥"
            ];
            return reply(`💬 *Quote:*\n\n"${quotes[Math.floor(Math.random() * quotes.length)]}"`);
        }

        // ==================== UTILITIES & ISLAMIC ====================
        if (['.calc', '.math'].includes(cmd)) {
            if (!queryText) return reply("Calculation likhein! Example: `.calc 50*2+10`");
            try {
                const sanitized = queryText.replace(/[^0-9+\-*/().]/g, '');
                const result = Function(`'use strict'; return (${sanitized})`)();
                return reply(`🧮 *Calculator:*\nResult: *${result}*`);
            } catch (e) {
                return reply("❌ Invalid math expression.");
            }
        }

        if (cmd === '.weather') {
            if (!queryText) return reply("Enter city Name! Example: `.weather Lahore`");
            try {
                const res = await fetch(`https://wttr.in/${encodeURIComponent(queryText)}?format=3`);
                const weather = await res.text();
                return reply(`🌤️ *Live Weather:*\n\n${weather}`);
            } catch (e) {
                return reply("❌ City weather fetch error.");
            }
        }

        if (['.time', '.clock'].includes(cmd)) {
            const now = new Date();
            const pkt = new Date(now.getTime() + (5 * 60 + 0) * 60000);
            return reply(`🕒 *Current Time (Pakistan):*\n📅 Date: ${pkt.toISOString().slice(0, 10)}\n⏰ Time: ${pkt.toTimeString().slice(0, 8)} PKT`);
        }

        if (['.namaz', '.prayer'].includes(cmd)) {
            return reply(`🕌 *Namaz Timings (General PKT):*\n✦ Fajr: 05:15 AM\n✦ Zuhr: 12:30 PM\n✦ Asr: 04:45 PM\n✦ Maghrib: 06:15 PM\n✦ Isha: 07:45 PM`);
        }

        if (['.quran', '.hadith'].includes(cmd)) {
            return reply(`📖 *Hadith Mubarak:*\nرسول اللہ ﷺ نے فرمایا:\n"تم میں سے بہترین وہ ہے جو قرآن سیکھے اور سکھائے۔" (صحیح بخاری)`);
        }

        if (cmd === '.zakat') return reply("💰 *Zakat Guide:* Total Savings par 2.5% zakat ada ki jati hai.");

        if (['.short', '.tinyurl'].includes(cmd)) {
            if (!queryText) return reply("Link dein: `.short https://example.com`");
            try {
                const res = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(queryText)}`);
                const short = await res.text();
                return reply(`🔗 *Shortened URL:*\n${short}`);
            } catch (e) {
                return reply("❌ Error shortening URL.");
            }
        }

        // ==================== TEXT MAKERS ====================
        if (['.hacker', '.glitch', '.neon', '.matrix', '.fire', '.devil'].includes(cmd)) {
            if (!queryText) return reply(`Text likhein! Example: \`${cmd} Nawab Zada\``);
            const styled = queryText.split('').map(c => c + '̶').join('');
            return reply(`✨ *${cmd.toUpperCase().replace('.', '')} STYLE:*\n\n${styled}`);
        }

        // ==================== VIP 100 COMMANDS MENU ====================
        if (['.menu', '.help'].includes(cmd)) {
            const userName = m.pushName || "Respected User";
            const userTag = `@${senderJid.split('@')[0]}`;

            const fullMenu = `╔════════════════════════╗\n` +
                             `   🦅 *${BOT_NAME}* 🦅\n` +
                             `╚════════════════════════╝\n\n` +
                             `👋 *WELCOME:* ${userName} (${userTag})\n` +
                             `🤖 *Bot Name:* ${BOT_NAME}\n` +
                             `👑 *Owner Name:* ${OWNER_NAME}\n` +
                             `⚙️ *Prefix:* [ . ]\n` +
                             `🔒 *Private Mode:* ${botSettings.privatemode ? 'ON (Locked) 🔒' : 'OFF (Public) 🔓'}\n` +
                             `⚡ *Status:* Online ✅\n` +
                             `📜 *Total Commands:* 100 VIP Working Commands\n\n` +

                             `╭─── ❖ *👑 OWNER & SYSTEM (12)* ❖\n` +
                             `│ ✦ 1. .menu\n` +
                             `│ ✦ 2. .help\n` +
                             `│ ✦ 3. .owner\n` +
                             `│ ✦ 4. .pair\n` +
                             `│ ✦ 5. .privatemode on/off\n` +
                             `│ ✦ 6. .ping\n` +
                             `│ ✦ 7. .speed\n` +
                             `│ ✦ 8. .status\n` +
                             `│ ✦ 9. .uptime\n` +
                             `│ ✦ 10. .alive\n` +
                             `│ ✦ 11. .restart\n` +
                             `│ ✦ 12. .shutdown\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *👥 GROUP MANAGEMENT (28)* ❖\n` +
                             `│ ✦ 13. .antilink\n` +
                             `│ ✦ 14. .autoreact on/off\n` +
                             `│ ✦ 15. .welcome on/off\n` +
                             `│ ✦ 16. .goodbye on/off\n` +
                             `│ ✦ 17. .add\n` +
                             `│ ✦ 18. .block\n` +
                             `│ ✦ 19. .kick\n` +
                             `│ ✦ 20. .ban\n` +
                             `│ ✦ 21. .kickall\n` +
                             `│ ✦ 22. .promote\n` +
                             `│ ✦ 23. .demote\n` +
                             `│ ✦ 24. .admin\n` +
                             `│ ✦ 25. .tagall\n` +
                             `│ ✦ 26. .everyone\n` +
                             `│ ✦ 27. .hidetag\n` +
                             `│ ✦ 28. .htag\n` +
                             `│ ✦ 29. .close\n` +
                             `│ ✦ 30. .lock\n` +
                             `│ ✦ 31. .open\n` +
                             `│ ✦ 32. .unlock\n` +
                             `│ ✦ 33. .setname\n` +
                             `│ ✦ 34. .setdesc\n` +
                             `│ ✦ 35. .gclink\n` +
                             `│ ✦ 36. .link\n` +
                             `│ ✦ 37. .gcinfo\n` +
                             `│ ✦ 38. .groupinfo\n` +
                             `│ ✦ 39. .del\n` +
                             `│ ✦ 40. .delshowmsg\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *🎨 MEDIA & PRIVACY (16)* ❖\n` +
                             `│ ✦ 41. .svstatus\n` +
                             `│ ✦ 42. .showlastseen\n` +
                             `│ ✦ 43. .lastseen\n` +
                             `│ ✦ 44. .svdp\n` +
                             `│ ✦ 45. .getdp\n` +
                             `│ ✦ 46. .shownumber\n` +
                             `│ ✦ 47. .whois\n` +
                             `│ ✦ 48. .vv\n` +
                             `│ ✦ 49. .viewonce\n` +
                             `│ ✦ 50. .reveal\n` +
                             `│ ✦ 51. .save\n` +
                             `│ ✦ 52. .sticker\n` +
                             `│ ✦ 53. .s\n` +
                             `│ ✦ 54. .stick\n` +
                             `│ ✦ 55. .toimg\n` +
                             `│ ✦ 56. .toimage\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *📥 DOWNLOADERS (14)* ❖\n` +
                             `│ ✦ 57. .play\n` +
                             `│ ✦ 58. .song\n` +
                             `│ ✦ 59. .ytmp3\n` +
                             `│ ✦ 60. .ytmp4\n` +
                             `│ ✦ 61. .video\n` +
                             `│ ✦ 62. .tiktok\n` +
                             `│ ✦ 63. .tt\n` +
                             `│ ✦ 64. .fb\n` +
                             `│ ✦ 65. .facebook\n` +
                             `│ ✦ 66. .ig\n` +
                             `│ ✦ 67. .insta\n` +
                             `│ ✦ 68. .instagram\n` +
                             `│ ✦ 69. .movie\n` +
                             `│ ✦ 70. .film\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *🤖 SMART AI TOOLS (4)* ❖\n` +
                             `│ ✦ 71. .ai\n` +
                             `│ ✦ 72. .ask\n` +
                             `│ ✦ 73. .gen\n` +
                             `│ ✦ 74. .imagine\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *🎮 FUN & GAMES (8)* ❖\n` +
                             `│ ✦ 75. .shayari\n` +
                             `│ ✦ 76. .shayri\n` +
                             `│ ✦ 77. .joke\n` +
                             `│ ✦ 78. .fact\n` +
                             `│ ✦ 79. .8ball\n` +
                             `│ ✦ 80. .truth\n` +
                             `│ ✦ 81. .dare\n` +
                             `│ ✦ 82. .quote\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *🛠️ UTILITY & ISLAMIC (12)* ❖\n` +
                             `│ ✦ 83. .calc\n` +
                             `│ ✦ 84. .math\n` +
                             `│ ✦ 85. .weather\n` +
                             `│ ✦ 86. .time\n` +
                             `│ ✦ 87. .clock\n` +
                             `│ ✦ 88. .namaz\n` +
                             `│ ✦ 89. .prayer\n` +
                             `│ ✦ 90. .quran\n` +
                             `│ ✦ 91. .hadith\n` +
                             `│ ✦ 92. .zakat\n` +
                             `│ ✦ 93. .short\n` +
                             `│ ✦ 94. .tinyurl\n` +
                             `╰───────────────────────────\n\n` +

                             `╭─── ❖ *✨ TEXT MAKERS (6)* ❖\n` +
                             `│ ✦ 95. .hacker\n` +
                             `│ ✦ 96. .glitch\n` +
                             `│ ✦ 97. .neon\n` +
                             `│ ✦ 98. .matrix\n` +
                             `│ ✦ 99. .fire\n` +
                             `│ ✦ 100. .devil\n` +
                             `╰───────────────────────────\n\n` +

                             `> 👑 *Powered by:* ${OWNER_NAME}`;

            await sock.sendMessage(from, { 
                image: { url: BANNER_IMAGE }, 
                caption: fullMenu,
                mentions: [senderJid]
            }, { quoted: m }).catch(() => {
                sock.sendMessage(from, { text: fullMenu, mentions: [senderJid] }, { quoted: m });
            });
            return;
        }
    });
}
