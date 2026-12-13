// Picks Revy's "thinking" lines from what the user actually sent. Local keyword match only:
// the real routing happens on the server, this just keeps the indicator honest to the prompt.

const CASUAL_RE = /^(?:hi|hello|hey|yo|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you|salamat|ok(?:ay)?|kumusta|kamusta|sige|nice|cool|great)\b[\s!.?]*$/i;
const SHORT_REPLY_RE = /^(?:yes|yeah|yep|sure|no|nope|not sure|oo|opo|hindi|sige|ok(?:ay)?|go(?: ahead)?|do it|[a-d][.)]?)\b/i;
const ACTION_RE = /\b(?:schedule|remind|reminder|log|record|add (?:a |my )?(?:vehicle|car|motor|bike)|switch|upcoming|pending|history|spent|expenses?|mark (?:as )?done|complete|briefing|priority|plan)\b/i;
const SYMPTOM_RE = /\b(?:nois|sound|squeak|squeal|grind|knock|rattl|whin|leak|smok|smell|vibrat|shak|overheat|won'?t start|cannot start|hard to start|stall|warning|light|dim|flicker|weak|slip|misfir|jerk|ingay|tagas|umuusok|ayaw)\w*/i;
const QUESTION_RE = /\?|^(?:what|which|how|why|when|is|are|can|should|ano|paano|bakit|kailan)\b|\b(?:best|recommend\w*|how often|how to|replace|change)\b/i;

export const pickThinkingSteps = ({
  text = '',
  hasImage = false,
  hasVideo = false,
  hasAudio = false,
  vehicleName = '',
  lastAssistantText = '',
} = {}) => {
  const vehicle = vehicleName && vehicleName.trim() ? vehicleName.trim() : 'vehicle';
  const msg = String(text || '').trim();

  if (hasVideo) return ['Watching your video', 'Listening for unusual sounds', `Comparing it with your ${vehicle}`, 'Preparing clear next steps'];
  if (hasImage) return ['Looking at your photo', `Matching it to your ${vehicle}`, 'Checking for visible issues', 'Preparing clear next steps'];
  if (hasAudio) return ['Listening to your recording', 'Checking that it is a vehicle sound', `Comparing it with typical ${vehicle} sounds`, 'Preparing clear next steps'];

  if (SHORT_REPLY_RE.test(msg) && msg.split(/\s+/).length <= 4 && String(lastAssistantText).includes('?')) {
    return ['Reading your answer', 'Picking up where we left off', 'Preparing the next step'];
  }
  if (CASUAL_RE.test(msg)) return ['Reading your message', 'Writing a reply'];
  if (SYMPTOM_RE.test(msg)) return ['Reading your vehicle symptoms', `Checking your ${vehicle} profile`, 'Analyzing likely causes', 'Preparing clear next steps'];
  if (ACTION_RE.test(msg)) return ['Understanding your request', `Checking your ${vehicle}`, 'Getting it ready for you'];
  if (QUESTION_RE.test(msg)) return ['Reading your question', `Looking up ${vehicle} details`, 'Putting together a clear answer'];
  return ['Reading your message', `Thinking about your ${vehicle}`, 'Preparing a reply'];
};

export default pickThinkingSteps;
