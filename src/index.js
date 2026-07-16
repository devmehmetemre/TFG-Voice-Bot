require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Partials,
  ActivityType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');

const config = require('./config');
const { handleVoiceStateUpdate } = require('./voiceHandler');
const { handleButton, handleModalSubmit, handleSelectMenu } = require('./buttonHandler');

// ──────────────────────────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
  ],
  partials: [Partials.Channel],
});

// ──────────────────────────────────────────────────────────────────────────────
client.once('ready', () => {
  console.log(`
╔══════════════════════════════════════╗
║      TFG Ses Kanalı Botu - Aktif    ║
╠══════════════════════════════════════╣
║  Bot: ${client.user.tag.padEnd(30)} ║
╚══════════════════════════════════════╝
  `);

  client.user.setActivity('🎙️ Ses kanalları yönetiliyor', { type: ActivityType.Watching });
});

// ──────────────────────────────────────────────────────────────────────────────
// Ses durumu değişikliği
// ──────────────────────────────────────────────────────────────────────────────
client.on('voiceStateUpdate', handleVoiceStateUpdate);

// ──────────────────────────────────────────────────────────────────────────────
// Etkileşimler
// ──────────────────────────────────────────────────────────────────────────────
client.on('interactionCreate', async (interaction) => {
  try {
    if (interaction.isButton()) {
      if (interaction.customId.startsWith('vc_')) {
        return await handleButton(interaction);
      }
    }

    if (interaction.isModalSubmit()) {
      return await handleModalSubmit(interaction);
    }

    if (interaction.isStringSelectMenu() || interaction.isUserSelectMenu()) {
      return await handleSelectMenu(interaction);
    }

    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === 'ses-kur') {
        return await handleSesKur(interaction);
      }
    }
  } catch (err) {
    console.error('Etkileşim hatası:', err);
    try {
      const errMsg = { content: '❌ Bir hata oluştu.', ephemeral: true };
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(errMsg);
      } else {
        await interaction.reply(errMsg);
      }
    } catch {}
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// /ses-kur komutu — #ses-paneli kanalına kurulum mesajı atar
// ──────────────────────────────────────────────────────────────────────────────
async function handleSesKur(interaction) {
  if (!interaction.member.permissions.has('Administrator')) {
    return interaction.reply({ content: '❌ Bu komutu kullanmak için yetkiniz yok.', ephemeral: true });
  }

  const embed = new EmbedBuilder()
    .setColor(config.colors.primary)
    .setTitle('🎙️ Özel Ses Kanalı Sistemi')
    .setDescription(
      `Aşağıdaki **"Özel Ses Kanalı Oluştur"** kanalına katılarak kendi özel ses kanalını oluşturabilirsin!\n\n` +
      `📌 **Nasıl çalışır?**\n` +
      `> 🔊 **Özel Ses Kanalı Oluştur** kanalına gir\n` +
      `> 🎛️ Otomatik olarak kişisel kanalın oluşturulur\n` +
      `> 📋 Bu kanalda kontrol paneli belirir\n` +
      `> ⚙️ Panelden kanalını dilediğin gibi yönet\n\n` +
      `**🛠️ Panel Özellikleri:**\n` +
      `\`📢 Kanal Adı\` \`👥 Limit\` \`🔒 Gizlilik\` \`⏰ Bekleme\` \`💬 Sohbet\`\n` +
      `\`✅ Güvenilir\` \`❌ Güvensiz\` \`📨 Davet\` \`🔇 Sessize Al\` \`🌐 Bölge\`\n` +
      `\`🚫 Engelle\` \`✔️ Engel Kaldır\` \`👑 Sahiplen\` \`🔀 Devret\` \`🗑️ Sil\``
    )
    .setFooter({ text: 'TFG Ses Sistemi • Kanalın sana özel' })
    .setTimestamp();

  await interaction.channel.send({ embeds: [embed] });
  await interaction.reply({ content: '✅ Kurulum mesajı gönderildi!', ephemeral: true });
}

// ──────────────────────────────────────────────────────────────────────────────
client.on('error', err => console.error('Discord hatası:', err));
process.on('unhandledRejection', err => console.error('İşlenmeyen hata:', err));

if (!config.token) {
  console.error('❌ BOT_TOKEN bulunamadı!');
  process.exit(1);
}

client.login(config.token);
