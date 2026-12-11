(function () {
    const audio = document.getElementById('alpineAmbientAudio');
    const video = document.getElementById('alpsFeatureVideo');
    const btn = document.getElementById('ambientSoundToggle');
    const iconOn = document.getElementById('speakerIconOn');
    const iconOff = document.getElementById('speakerIconOff');

    if (!audio || !btn) return;

    const STORAGE_ENABLED_KEY = 'swissAlpineAudioEnabled';
    const STORAGE_TIME_KEY = 'swissAlpineAudioTime';

    let pausedByExternalTab = false;
    let navigatingWithinSite = false;
    let hasRestoredTime = false;

    function updateSpeakerUI(isPlaying) {
        if (isPlaying) {
            btn.classList.remove('is-muted');
            if (iconOn) iconOn.style.display = 'block';
            if (iconOff) iconOff.style.display = 'none';
        } else {
            btn.classList.add('is-muted');
            if (iconOn) iconOn.style.display = 'none';
            if (iconOff) iconOff.style.display = 'block';
        }
    }

    function restoreSavedTimeIfNeeded() {
        if (hasRestoredTime) return;
        try {
            const savedTime = parseFloat(sessionStorage.getItem(STORAGE_TIME_KEY) || '0');
            if (!Number.isNaN(savedTime) && savedTime > 0 && audio.readyState >= 1) {
                const maxTime = Number.isFinite(audio.duration) && audio.duration > 0
                    ? Math.max(0, audio.duration - 0.5)
                    : savedTime;
                audio.currentTime = Math.min(savedTime, maxTime);
                hasRestoredTime = true;
            }
        } catch (e) {}
    }

    function saveState() {
        try {
            sessionStorage.setItem(STORAGE_ENABLED_KEY, !audio.paused ? '1' : '0');
            if (!Number.isNaN(audio.currentTime)) {
                sessionStorage.setItem(STORAGE_TIME_KEY, String(audio.currentTime));
            }
        } catch (e) {}
    }

    async function playAmbient(byUser = false) {
        if (!byUser && video && !video.paused) return;

        restoreSavedTimeIfNeeded();

        try {
            await audio.play();
            pausedByExternalTab = false;
            sessionStorage.setItem(STORAGE_ENABLED_KEY, '1');
            updateSpeakerUI(true);
        } catch (err) {
            updateSpeakerUI(false);
            if (byUser) {
                sessionStorage.setItem(STORAGE_ENABLED_KEY, '0');
            }
        }
    }

    function pauseAmbient(markExternalTab = false) {
        audio.pause();
        updateSpeakerUI(false);
        if (markExternalTab) {
            pausedByExternalTab = true;
        } else {
            sessionStorage.setItem(STORAGE_ENABLED_KEY, '0');
        }
        saveState();
    }

    function handleFirstGesture() {
        const pref = sessionStorage.getItem(STORAGE_ENABLED_KEY);
        if (pref === '0') return;
        if (audio.paused && (!video || video.paused)) {
            playAmbient(false);
        }
    }

    // تتبع الروابط الداخلية والخارجية
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!link || !link.href) return;

        const isExternalTab = link.target === '_blank';
        let isSameOrigin = false;
        try {
            const targetUrl = new URL(link.href, window.location.href);
            isSameOrigin = targetUrl.origin === window.location.origin;
        } catch (err) {}

        if (isSameOrigin && !isExternalTab) {
            navigatingWithinSite = true;
            saveState();
        } else if (isExternalTab || !isSameOrigin) {
            if (!audio.paused) {
                pauseAmbient(true);
            }
        }
    });

    // استعادة الوقت بمجرد تحميل بيانات الصوت، ومحاولة التشغيل التلقائي إن سمح المتصفح
    audio.addEventListener('loadedmetadata', () => {
        restoreSavedTimeIfNeeded();
    });

    audio.addEventListener('canplay', () => {
        restoreSavedTimeIfNeeded();
        const pref = sessionStorage.getItem(STORAGE_ENABLED_KEY);
        if (pref !== '0' && audio.paused && (!video || video.paused)) {
            playAmbient(false);
        }
    });

    window.addEventListener('DOMContentLoaded', () => {
        const pref = sessionStorage.getItem(STORAGE_ENABLED_KEY);
        if (pref === '0') {
            updateSpeakerUI(false);
            return;
        }
        playAmbient(false);
    });

    // أول تفاعل حقيقي في الصفحة (لمس / كليك / كيبورد) يشغل الصوت ما لم يُغلق يدويًا
    document.addEventListener('pointerdown', handleFirstGesture, { passive: true });
    document.addEventListener('keydown', handleFirstGesture);

    // زر السماعة للتحكم اليدوي
    btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (audio.paused) {
            if (video && !video.paused) {
                video.pause();
            }
            playAmbient(true);
        } else {
            pauseAmbient(false);
        }
    });

    // إيقاف الصوت تلقائيًا عندما يبدأ الفيديو بالعمل
    if (video) {
        video.addEventListener('play', () => {
            pauseAmbient(false);
        });
    }

    // إيقاف الصوت عند الخروج لتبويب خارجي، وإرجاعه عند العودة لنفس التبويب إذا كان شغالًا
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            if (!navigatingWithinSite && !audio.paused) {
                pauseAmbient(true);
            }
        } else {
            navigatingWithinSite = false;
            const pref = sessionStorage.getItem(STORAGE_ENABLED_KEY);
            if (pausedByExternalTab && pref === '1' && (!video || video.paused)) {
                playAmbient(false);
            }
        }
    });

    window.addEventListener('pagehide', () => {
        saveState();
    });

    audio.addEventListener('timeupdate', () => {
        if (!audio.paused) {
            saveState();
        }
    });
})();