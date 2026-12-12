// 효과음 · 음성 안내 켜기/끄기 버튼 (설정 화면과 운동 화면에서 같이 써요)
import { sfxAllowed, voiceAllowed } from '../soundPrefs.js';

export default function SoundToggles({ sound, onToggle }) {
  return (
    <>
      {sfxAllowed && (
        <button
          type="button"
          className="toggle"
          aria-pressed={sound.sfx}
          onClick={() => onToggle('sfx')}
        >
          효과음 {sound.sfx ? '켜짐' : '꺼짐'}
        </button>
      )}
      {voiceAllowed && (
        <button
          type="button"
          className="toggle"
          aria-pressed={sound.voice}
          onClick={() => onToggle('voice')}
        >
          음성 안내 {sound.voice ? '켜짐' : '꺼짐'}
        </button>
      )}
    </>
  );
}

export const hasSoundToggles = sfxAllowed || voiceAllowed;
