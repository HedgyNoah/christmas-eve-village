import { GIFTS, PICK_FORM_KEY, HOUSES_AND_VILLAGERS } from './config.js';
import { PHASES, nextGift } from './state.js';

const VILLAGER_MAP = new Map(
  HOUSES_AND_VILLAGERS.flatMap((h) =>
    h.villagers.map((v) => [
      v.id,
      { ...v, houseName: h.houseName },
    ])
  )
);

const GIFT_MAP = new Map(GIFTS.map((g) => [g.id, g]));

const DOOR_MESSAGES = [
  'Tap the doors 3 times to enter',
  'Knock 1 of 3. Warm light glows behind the door.',
  'Knock 2 of 3. The latch begins to turn.',
  'Welcome to the Christmas Eve Village.',
];

// Emailed picks are stored apart from shared ones, because only an emailed pick is known to arrive.
const PICK_KEY = PICK_FORM_KEY ? 'village-dinner-emailed' : 'village-dinner-pick';

function loadPick() {
  try {
    return localStorage.getItem(PICK_KEY);
  } catch {
    return null;
  }
}

function savePick(pick) {
  try {
    localStorage.setItem(PICK_KEY, pick);
  } catch {
    // Storage is blocked, so the pick only shows until a reload.
  }
}

// Emails the message through the form service. Returns what happened.
async function emailPick(message) {
  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: PICK_FORM_KEY,
        subject: 'Dinner date picked',
        from_name: 'Christmas Eve Village',
        message,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(`The form answered ${response.status}`);
    return 'emailed';
  } catch (error) {
    console.warn('Could not email the dinner pick.', error);
    return 'unsent';
  }
}

// Opens the phone's share sheet, or copies the message where there is none. Returns what happened.
async function sharePick(message) {
  if (navigator.share) {
    try {
      await navigator.share({ text: message });
      return 'shared';
    } catch (error) {
      if (error.name === 'AbortError') return 'closed';
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function createUI({ store, world, audio }) {
  // Door overlay elements
  const doorOverlay = document.getElementById('door-overlay');
  const doorStage = document.getElementById('door-stage');
  const doorPrompt = document.getElementById('door-prompt');
  const doorDots = Array.from(document.querySelectorAll('.door-dot'));
  const doorSparkles = document.getElementById('door-sparkles');

  // HUD elements
  const hud = document.getElementById('hud');
  const giftProgressText = document.getElementById('gift-progress-text');
  const giftProgressPill = document.getElementById('gift-progress-pill');
  const btnSound = document.getElementById('btn-sound');
  const btnFaceTree = document.getElementById('btn-face-tree');
  const controlsHint = document.getElementById('controls-hint');
  const actionPill = document.getElementById('nearby-action-pill');
  const actionPillText = document.getElementById('nearby-action-text');
  const btnHitRoss = document.getElementById('btn-hit-ross');
  const rossHitToast = document.getElementById('ross-hit-toast');

  // Joystick elements
  const joystickZone = document.getElementById('joystick-zone');
  const joystickKnob = document.getElementById('joystick-knob');

  // Villager dialogue elements
  const dialogueOverlay = document.getElementById('dialogue-overlay');
  const dialogueName = document.getElementById('dialogue-name');
  const dialogueRole = document.getElementById('dialogue-role');
  const dialogueGreeting = document.getElementById('dialogue-greeting');
  const dialogueHint = document.getElementById('dialogue-hint');
  const btnDialogueTree = document.getElementById('btn-dialogue-tree');
  const btnDialogueClose = document.getElementById('btn-dialogue-close');

  // Gift modal elements
  const giftOverlay = document.getElementById('gift-overlay');
  const giftCard = document.getElementById('gift-card');
  const giftRibbonAccent = document.getElementById('gift-ribbon-accent');
  const giftTag = document.getElementById('gift-tag');
  const giftTitle = document.getElementById('gift-title');
  const giftBody = document.getElementById('gift-body');
  const giftChoices = document.getElementById('gift-choices');
  const giftChoiceStatus = document.getElementById('gift-choice-status');
  const giftChoiceShare = document.getElementById('gift-choice-share');
  const giftAfter = document.getElementById('gift-after');
  const giftLink = document.getElementById('gift-link');
  const btnGiftClose = document.getElementById('btn-gift-close');

  // Guide to the next gift
  const giftGuide = document.getElementById('gift-guide');
  const giftGuideArrow = document.getElementById('gift-guide-arrow');
  const giftGuideText = document.getElementById('gift-guide-text');
  let guideRafId = null;

  let dinnerPick = loadPick();
  let dinnerOutcome = dinnerPick && PICK_FORM_KEY ? 'emailed' : undefined;

  let doorFinishTimer = null;
  let hintHideTimer = null;
  let rossToastTimer = null;

  // ---------------------------------------------------------------------------
  // Locked Double Doors Interaction
  // ---------------------------------------------------------------------------
  function spawnDoorSparkles(count = 10) {
    if (!doorSparkles) return;
    for (let i = 0; i < count; i++) {
      const spark = document.createElement('span');
      spark.className = 'door-spark';
      const angle = Math.random() * Math.PI * 2;
      const dist = 42 + Math.random() * 95;
      spark.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      spark.style.setProperty('--ty', `${Math.sin(angle) * dist - 20}px`);
      spark.style.animationDelay = `${Math.random() * 80}ms`;
      doorSparkles.appendChild(spark);
      window.setTimeout(() => spark.remove(), 750);
    }
  }

  function handleDoorTap() {
    if (store.getState().phase !== PHASES.LOCKED_DOOR) return;
    audio.unlock();
    store.dispatch({ type: 'TAP_DOOR' });
  }

  doorOverlay.addEventListener('click', handleDoorTap);
  doorOverlay.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleDoorTap();
    }
  });

  // ---------------------------------------------------------------------------
  // HUD Controls & Contextual Action Pill
  // ---------------------------------------------------------------------------
  btnSound.addEventListener('click', () => {
    audio.unlock();
    store.dispatch({ type: 'TOGGLE_SOUND' });
  });

  btnFaceTree.addEventListener('click', () => {
    world.focusTree();
  });

  actionPill.addEventListener('click', () => {
    const { nearbyTarget } = store.getState();
    if (nearbyTarget) {
      world.interactWith(nearbyTarget);
    }
  });

  btnHitRoss.addEventListener('click', () => {
    audio.unlock();
    const quip = world.hitRoss();
    if (!quip) return;
    audio.playBatHit();
    rossHitToast.textContent = quip;
    rossHitToast.classList.add('is-visible');
    if (rossToastTimer) window.clearTimeout(rossToastTimer);
    rossToastTimer = window.setTimeout(() => {
      rossHitToast.classList.remove('is-visible');
    }, 2200);
  });

  // Villager Dialogue buttons
  btnDialogueTree.addEventListener('click', () => {
    store.dispatch({ type: 'CLOSE_OVERLAY' });
    world.focusTree();
  });

  btnDialogueClose.addEventListener('click', () => {
    store.dispatch({ type: 'CLOSE_OVERLAY' });
  });

  dialogueOverlay.addEventListener('click', (e) => {
    if (e.target === dialogueOverlay) {
      store.dispatch({ type: 'CLOSE_OVERLAY' });
    }
  });

  // Gift Modal buttons
  btnGiftClose.addEventListener('click', () => {
    store.dispatch({ type: 'CLOSE_OVERLAY' });
  });

  giftOverlay.addEventListener('click', (e) => {
    if (e.target === giftOverlay) {
      store.dispatch({ type: 'CLOSE_OVERLAY' });
    }
  });

  // ---------------------------------------------------------------------------
  // Gift Note Contents
  // ---------------------------------------------------------------------------
  function setText(element, text) {
    element.textContent = text ?? '';
    element.hidden = !text;
  }

  function renderDinner(gift, outcome) {
    const pick = gift.choices ? dinnerPick : null;
    for (const button of giftChoices.children) {
      button.disabled = outcome === 'sending';
      button.setAttribute('aria-pressed', String(button.textContent === pick));
    }
    const status = {
      sending: 'Sending your pick to me...',
      emailed: `You picked ${pick}. I got your answer!`,
      unsent: 'That did not send. Tap the button below to send it to me.',
      copied: 'Your answer is copied. Paste it in our chat to send it to me.',
      failed: `Please text me your pick: ${pick}`,
    }[outcome];
    setText(giftChoiceStatus, pick && (status ?? `You picked ${pick}. Send it to me so I know.`));
    giftChoiceShare.hidden = !pick || outcome === 'sending' || outcome === 'emailed';
  }

  async function sendDinner(gift, send) {
    const pick = dinnerPick;
    dinnerOutcome = send === emailPick ? 'sending' : undefined;
    renderDinner(gift, dinnerOutcome);
    dinnerOutcome = await send(gift.choiceMessage.replace('{choice}', pick));
    if (dinnerOutcome === 'emailed') savePick(pick);
    if (store.getState().activeGiftId === gift.id) renderDinner(gift, dinnerOutcome);
  }

  giftChoiceShare.addEventListener('click', () => {
    sendDinner(GIFT_MAP.get(store.getState().activeGiftId), sharePick);
  });

  function renderGift(gift) {
    giftRibbonAccent.style.backgroundColor = gift.accentHex;
    giftCard.style.setProperty('--gift-accent', gift.accentHex);
    giftTag.textContent = gift.noteTag;
    giftTitle.textContent = gift.noteTitle;
    setText(giftBody, gift.noteBody);
    setText(giftAfter, gift.noteAfter);

    giftChoices.hidden = !gift.choices;
    giftChoices.replaceChildren(
      ...(gift.choices ?? []).map((choice) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'gift-choice';
        button.textContent = choice;
        button.addEventListener('click', () => {
          dinnerPick = choice;
          if (!PICK_FORM_KEY) savePick(choice);
          sendDinner(gift, PICK_FORM_KEY ? emailPick : sharePick);
        });
        return button;
      })
    );
    renderDinner(gift, dinnerOutcome);

    giftLink.hidden = !gift.link;
    if (gift.link) {
      giftLink.textContent = gift.link.label;
      giftLink.href = gift.link.url;
    }
    giftCard.scrollTop = 0;
  }

  function renderGuide(state) {
    const gift = nextGift(state);
    const show = state.phase === PHASES.EXPLORING && Boolean(gift);
    giftGuide.classList.toggle('is-visible', show);
    if (show) {
      const text =
        gift === GIFTS[0]
          ? `Start on the left. Open ${gift.label} first`
          : `Next, go around the tree to ${gift.label}`;
      if (giftGuideText.textContent !== text) giftGuideText.textContent = text;
      if (guideRafId === null) turnGuideArrow();
    } else if (guideRafId !== null) {
      window.cancelAnimationFrame(guideRafId);
      guideRafId = null;
    }
  }

  function turnGuideArrow() {
    giftGuideArrow.style.transform = `rotate(${world.getGuideAngle()}rad)`;
    guideRafId = window.requestAnimationFrame(turnGuideArrow);
  }

  // Keyboard Escape closes active overlay
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const { phase } = store.getState();
      if (phase === PHASES.DIALOGUE || phase === PHASES.GIFT_OPEN) {
        store.dispatch({ type: 'CLOSE_OVERLAY' });
      }
    }
  });

  // ---------------------------------------------------------------------------
  // Mobile Virtual Thumb Joystick
  // ---------------------------------------------------------------------------
  let joyPointerId = null;
  let joyCenterX = 0;
  let joyCenterY = 0;
  const JOY_MAX_RADIUS = 38;

  function resetJoystick() {
    joyPointerId = null;
    joystickKnob.style.transform = 'translate3d(0, 0, 0)';
    joystickZone.classList.remove('is-active');
    world.setMoveInput(0, 0);
  }

  joystickZone.addEventListener('pointerdown', (e) => {
    if (store.getState().phase !== PHASES.EXPLORING) return;
    e.stopPropagation();
    joyPointerId = e.pointerId;
    joystickZone.setPointerCapture(e.pointerId);
    const rect = joystickZone.getBoundingClientRect();
    joyCenterX = rect.left + rect.width / 2;
    joyCenterY = rect.top + rect.height / 2;
    joystickZone.classList.add('is-active');
    updateJoystick(e.clientX, e.clientY);
  });

  joystickZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  });

  joystickZone.addEventListener('pointerup', (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    resetJoystick();
  });

  joystickZone.addEventListener('pointercancel', (e) => {
    if (e.pointerId !== joyPointerId) return;
    resetJoystick();
  });

  function updateJoystick(clientX, clientY) {
    let dx = clientX - joyCenterX;
    let dy = clientY - joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > JOY_MAX_RADIUS) {
      dx = (dx / dist) * JOY_MAX_RADIUS;
      dy = (dy / dist) * JOY_MAX_RADIUS;
    }
    joystickKnob.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
    world.setMoveInput(dx / JOY_MAX_RADIUS, dy / JOY_MAX_RADIUS);
  }

  // ---------------------------------------------------------------------------
  // Render UI from Store State
  // ---------------------------------------------------------------------------
  function render(state, event) {
    // 1. Locked Doors & Opening Transition
    doorOverlay.dataset.taps = String(state.doorTaps);
    doorPrompt.textContent = DOOR_MESSAGES[state.doorTaps] || DOOR_MESSAGES[0];
    doorDots.forEach((dot, idx) => {
      dot.classList.toggle('is-lit', idx < state.doorTaps);
    });

    if (event?.type === 'TAP_DOOR') {
      if (event.unlocked) {
        audio.playDoorOpen();
        spawnDoorSparkles(22);
        doorOverlay.classList.add('is-opening');
        doorOverlay.setAttribute('aria-hidden', 'true');
        if (doorFinishTimer) window.clearTimeout(doorFinishTimer);
        doorFinishTimer = window.setTimeout(() => {
          store.dispatch({ type: 'FINISH_DOOR_OPEN' });
        }, 1180);
      } else {
        audio.playKnock(event.tapIndex);
        spawnDoorSparkles(10);
        doorStage.classList.remove('is-shaking');
        // Force reflow so rapid consecutive taps retrigger shake cleanly
        void doorStage.offsetWidth;
        doorStage.classList.add('is-shaking');
      }
    }

    if (event?.type === 'FINISH_DOOR_OPEN') {
      doorOverlay.classList.add('is-gone');
      if (state.soundEnabled) {
        audio.startAmbience();
      }
      if (hintHideTimer) window.clearTimeout(hintHideTimer);
      hintHideTimer = window.setTimeout(() => {
        controlsHint.classList.add('is-subtle');
      }, 6500);
    }

    // 2. HUD visibility
    const showHud =
      state.phase === PHASES.EXPLORING ||
      state.phase === PHASES.DIALOGUE ||
      state.phase === PHASES.GIFT_OPEN;
    hud.classList.toggle('is-visible', showHud);

    // Gift progress counter
    const openedCount = state.openedGiftIds.size;
    const totalGifts = GIFTS.length;
    giftProgressText.textContent = `${openedCount} / ${totalGifts} Gifts Opened`;
    giftProgressPill.classList.toggle('is-complete', openedCount >= totalGifts);

    // Sound toggle state
    btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
    btnSound.classList.toggle('is-muted', !state.soundEnabled);
    btnSound.querySelector('.hud-btn-label').textContent = state.soundEnabled
      ? 'Sound On'
      : 'Muted';
    if (event?.type === 'TOGGLE_SOUND') {
      audio.setEnabled(state.soundEnabled);
    }

    // Nearby contextual action pill + Ross bat button
    const showActionPill =
      state.phase === PHASES.EXPLORING && Boolean(state.nearbyTarget);
    actionPill.classList.toggle('is-visible', showActionPill);
    if (state.nearbyTarget) {
      actionPillText.textContent = state.nearbyTarget.label;
    }
    const showHitRoss =
      showActionPill && state.nearbyTarget?.id === 'villager-ross';
    btnHitRoss.classList.toggle('is-visible', showHitRoss);

    // 3. Villager Dialogue Card
    const isDialogue = state.phase === PHASES.DIALOGUE && Boolean(state.activeVillagerId);
    dialogueOverlay.classList.toggle('is-open', isDialogue);
    dialogueOverlay.setAttribute('aria-hidden', String(!isDialogue));
    if (isDialogue) {
      const villager = VILLAGER_MAP.get(state.activeVillagerId);
      if (villager) {
        dialogueName.textContent = villager.name;
        dialogueRole.textContent = `${villager.role} · ${villager.houseName}`;
        dialogueGreeting.textContent = villager.greeting;
        dialogueHint.textContent = villager.treeHint;
      }
      if (event?.type === 'TALK_VILLAGER') {
        audio.playVillagerChime();
      }
    }

    // 4. Gift Note Modal
    const isGiftOpen = state.phase === PHASES.GIFT_OPEN && Boolean(state.activeGiftId);
    giftOverlay.classList.toggle('is-open', isGiftOpen);
    giftOverlay.setAttribute('aria-hidden', String(!isGiftOpen));
    if (isGiftOpen) {
      if (event?.type === 'OPEN_GIFT') {
        renderGift(GIFT_MAP.get(state.activeGiftId));
        audio.playGiftOpen();
      }
    }

    // 5. Guide to the next gift
    renderGuide(state);

    // Reset joystick if leaving EXPLORING phase
    if (state.phase !== PHASES.EXPLORING && joyPointerId !== null) {
      resetJoystick();
    }
  }

  const unsubscribe = store.subscribe(render);
  render(store.getState(), null);

  return {
    dispose() {
      unsubscribe();
      if (guideRafId !== null) window.cancelAnimationFrame(guideRafId);
      if (doorFinishTimer) window.clearTimeout(doorFinishTimer);
      if (hintHideTimer) window.clearTimeout(hintHideTimer);
      if (rossToastTimer) window.clearTimeout(rossToastTimer);
    },
  };
}
