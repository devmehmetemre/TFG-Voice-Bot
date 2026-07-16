require('dotenv').config();

module.exports = {
  token: process.env.BOT_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId: process.env.GUILD_ID,
  createChannelId: process.env.CREATE_CHANNEL_ID,  // "Özel Ses Kanalı Oluştur" kanalı
  voiceCategoryId: process.env.VOICE_CATEGORY_ID,  // Kanalların açılacağı kategori
  panelChannelId: process.env.PANEL_CHANNEL_ID,    // #ses-paneli kanalı

  colors: {
    primary: 0x5865F2,
    success: 0x57F287,
    danger: 0xED4245,
    warning: 0xFEE75C,
    dark: 0x2B2D31,
  },
};
