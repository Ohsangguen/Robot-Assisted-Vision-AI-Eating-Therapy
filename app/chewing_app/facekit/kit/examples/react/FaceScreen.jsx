// React에서 쓰는 예시. face-engine.js와 face-player.js를 먼저 불러오거나 import 해서 window.MA / FacePlayer를 준비
// <FaceScreen state="씹기 양쪽" count={{ n: 23, tot: 44, mode: 'bar' }} styleKey="s4" />
import { useEffect, useRef } from 'react';
import MA from '../../src/face-engine.js';        // 번들러에서는 module.exports로 들어옴
import FacePlayer from '../../src/face-player.js';

export default function FaceScreen({ state = '대기', count = null, styleKey = 's2', onStateEnd }) {
  const box = useRef(null);
  const player = useRef(null);

  useEffect(() => {
    player.current = new FacePlayer(box.current, { engine: MA, style: styleKey, initial: state, onStateEnd });
    return () => player.current.destroy();
    // 처음 한 번만 만든다. 아래 effect들이 값 변화를 전달
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { player.current?.setState(state); }, [state]);
  useEffect(() => { player.current?.setStyle(styleKey); }, [styleKey]);
  useEffect(() => {
    if (!player.current) return;
    if (count) player.current.setCount(count.n, count.tot, count.mode);
    else player.current.clearCount();
  }, [count?.n, count?.tot, count?.mode]);

  return <div ref={box} style={{ width: '100%', aspectRatio: '844 / 390', borderRadius: 12, overflow: 'hidden' }} />;
}
