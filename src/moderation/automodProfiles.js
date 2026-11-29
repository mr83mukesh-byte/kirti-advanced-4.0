export const AUTOMOD_PROFILES = Object.freeze({
  'invite-links': Object.freeze({ key: 'invite-links', label: "Discord invite links", pattern: new RegExp("(?:https?:\\/\\/)?(?:www\\.)?(?:discord\\.gg|discord(?:app)?\\.com\\/invite)\\/[\\w-]+", "i") }),
  'external-links': Object.freeze({ key: 'external-links', label: "External links", pattern: new RegExp("https?:\\/\\/[^\\s]+", "i") }),
  'mass-mentions': Object.freeze({ key: 'mass-mentions', label: "Mass mentions", pattern: new RegExp("(?:@everyone|@here)", "i") }),
  'mention-bursts': Object.freeze({ key: 'mention-bursts', label: "Mention bursts", pattern: new RegExp("(?:<@!?\\d{17,20}>[\\s,]*){6,}", "") }),
  'excessive-caps': Object.freeze({ key: 'excessive-caps', label: "Excessive uppercase text", pattern: null }),
  'repeated-characters': Object.freeze({ key: 'repeated-characters', label: "Repeated character floods", pattern: new RegExp("(.)\\1{11,}", "i") }),
  'repeated-punctuation': Object.freeze({ key: 'repeated-punctuation', label: "Repeated punctuation floods", pattern: new RegExp("[!?.,_*~-]{12,}", "") }),
  'zalgo-text': Object.freeze({ key: 'zalgo-text', label: "Zalgo combining marks", pattern: new RegExp("[\\u0300-\\u036f]{6,}", "") }),
  'zero-width-flood': Object.freeze({ key: 'zero-width-flood', label: "Zero-width character floods", pattern: new RegExp("[\\u200b\\u200c\\u200d]{5,}", "") }),
  'shortened-links': Object.freeze({ key: 'shortened-links', label: "Known URL shorteners", pattern: new RegExp("https?:\\/\\/(?:bit\\.ly|tinyurl\\.com|t\\.co|goo\\.gl|ow\\.ly|is\\.gd|cutt\\.ly)\\/", "i") }),
  'ip-address-links': Object.freeze({ key: 'ip-address-links', label: "Raw IP address links", pattern: new RegExp("https?:\\/\\/(?:\\d{1,3}\\.){3}\\d{1,3}", "i") }),
  'punycode-links': Object.freeze({ key: 'punycode-links', label: "Punycode domains", pattern: new RegExp("https?:\\/\\/[^\\s]*xn--[^\\s]*", "i") }),
  'credential-links': Object.freeze({ key: 'credential-links', label: "Credential-themed links", pattern: new RegExp("https?:\\/\\/[^\\s]*(?:login|verify|password|credential)[^\\s]*", "i") }),
  'nitro-scam-phrases': Object.freeze({ key: 'nitro-scam-phrases', label: "Nitro scam phrases", pattern: new RegExp("\\b(?:free|claim|gift)\\s+(?:discord\\s+)?nitro\\b", "i") }),
  'password-requests': Object.freeze({ key: 'password-requests', label: "Password solicitation", pattern: new RegExp("\\b(?:send|share|give)\\s+(?:me\\s+)?your\\s+password\\b", "i") }),
  'token-requests': Object.freeze({ key: 'token-requests', label: "Discord token solicitation", pattern: new RegExp("\\b(?:send|share|paste)\\s+(?:your\\s+)?(?:discord\\s+)?token\\b", "i") }),
  'executable-links': Object.freeze({ key: 'executable-links', label: "Executable file links", pattern: new RegExp("https?:\\/\\/[^\\s]+\\.(?:exe|scr|bat|cmd|ps1|vbs|msi)(?:\\?[^\\s]*)?$", "i") }),
  'emoji-flood': Object.freeze({ key: 'emoji-flood', label: "Emoji floods", pattern: null }),
  'attachment-flood': Object.freeze({ key: 'attachment-flood', label: "Attachment floods", pattern: null }),
  'duplicate-messages': Object.freeze({ key: 'duplicate-messages', label: "Duplicate message bursts", pattern: null }),
});
const duplicateWindow = new Map();
export function detectAutomodProfile(key, message) {
  const content = String(message.content ?? '');
  const profile = AUTOMOD_PROFILES[key];
  if (!profile) return false;
  if (key === 'excessive-caps') return content.length >= 25 && (content.match(/[A-Z]/g) ?? []).length / Math.max(1, (content.match(/[A-Za-z]/g) ?? []).length) >= 0.85;
  if (key === 'emoji-flood') return (content.match(/\\p{Extended_Pictographic}/gu) ?? []).length >= 15;
  if (key === 'attachment-flood') return (message.attachments?.size ?? 0) >= 6;
  if (key === 'duplicate-messages') { const id=message.guild.id+':'+message.author.id; const now=Date.now(); const old=duplicateWindow.get(id); duplicateWindow.set(id,{content,now}); for(const [k,v] of duplicateWindow) if(now-v.now>12000) duplicateWindow.delete(k); return Boolean(old && old.content===content && now-old.now<12000); }
  profile.pattern.lastIndex=0;
  return profile.pattern ? profile.pattern.test(content) : false;
}
