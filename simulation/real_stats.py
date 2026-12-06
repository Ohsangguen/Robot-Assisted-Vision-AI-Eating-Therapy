# real_stats.py — 실제 영상 θ 의 저작 운동 통계 (진폭·주기·속도·투입). v0.4 시뮬레이터를 이 분포에 맞췄다.
import numpy as np, sys, os
DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")
from scipy.signal import savgol_filter, find_peaks
FPS=60
def valid60(good, fps_src, n60):
    t_src=np.arange(len(good))/fps_src; t60=np.arange(n60)/FPS
    return np.interp(t60,t_src,good.astype(float))>0.5
def kin_stats(th_mm, valid=None, intake_mm=25.0):
    """θ[mm] (60fps) → 주기별 통계 dict"""
    sm=savgol_filter(th_mm,11,3); v=savgol_filter(th_mm,11,3,deriv=1,delta=1/FPS)
    if valid is None: valid=np.ones(len(sm),bool)
    peaks,_=find_peaks(sm,distance=int(0.3*FPS),prominence=2.0)
    troughs,_=find_peaks(-sm,distance=int(0.3*FPS),prominence=2.0)
    intake,_=find_peaks(sm,height=intake_mm,distance=int(1.5*FPS))
    # 주기: 연속 극소 사이
    amps=[];per=[];vclose=[];vopen=[];tmin=[];dwell=[]
    for a,b in zip(troughs[:-1],troughs[1:]):
        if not valid[a:b].all(): continue
        seg=sm[a:b]; 
        if seg.max()>intake_mm: continue                        # 투입 주기는 제외
        amps.append(seg.max()-min(sm[a],sm[b])); per.append((b-a)/FPS)
        vclose.append(-v[a:b].min()); vopen.append(v[a:b].max()); tmin.append(min(sm[a],sm[b]))
        dwell.append(((seg-seg.min())<1.0).sum()/FPS)
    return dict(n_cycles=len(amps), amp=np.array(amps), period=np.array(per), rate=1/np.array(per), vclose=np.array(vclose), vopen=np.array(vopen),
                trough=np.array(tmin), dwell=np.array(dwell), n_intake=len(intake), intake_h=sm[intake], intake_gap=np.diff(intake)/FPS if len(intake)>1 else np.array([]))
def summarize(name, st):
    q=lambda x: f"{np.percentile(x,10):.2f}/{np.median(x):.2f}/{np.percentile(x,90):.2f}" if len(x) else "-"
    print(f"[{name}] 주기 {st['n_cycles']} | 진폭 mm {q(st['amp'])} | 주기 s {q(st['period'])} (rate Hz {q(st['rate'])}) | 폐구속도 mm/s {q(st['vclose'])} | 개구속도 {q(st['vopen'])} | 극소 mm {q(st['trough'])} | 체류 s {q(st['dwell'])} | 투입 {st['n_intake']}회 높이 mm {q(st['intake_h'])} 간격 s {q(st['intake_gap'])}")
if __name__=="__main__":
    for k in ["porridge","daechang"]:
        th=np.load(os.path.join(DATA,f"{k}_theta60.npy"))*100; g=np.load(os.path.join(DATA,f"{k}_good.npy")); v=valid60(g,30.0,len(th))
        st=kin_stats(th,v); summarize(k,st)
