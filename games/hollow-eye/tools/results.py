"""Summarize paired frame tests under checks/. Run after coverage.py for both skies."""
from pathlib import Path
from statistics import mean,median
from shutil import copyfile
import os, csv, re, sys
os.chdir(Path(__file__).resolve().parents[1])
names=dict(re.findall(r"^  '([^']+>[^']+)': '([^']+)'",Path('src/combos.js').read_text(),re.M))
assert len(names)==35
dest=Path('checks'); dest.mkdir(exist_ok=True)
def seconds(xs,threshold=3):
    # Estimate the fraction of each sample interval spent above threshold.
    total=0
    for a,b in zip(xs,xs[1:]):
        lo,hi=sorted((a,b))
        if lo>=threshold:total+=1
        elif hi>threshold:total+=(hi-threshold)/(hi-lo)
    return total/(len(xs)-1)
def read(build,sky):
    src=Path('shots')/build/(str(sky)+'.csv')
    if not src.is_file():src=dest/src.parent.name.replace(' ','')/src.name
    data={}
    with src.open() as f:
        reader=csv.reader(f)
        header=next(reader)
        assert list(map(int,header[5:]))==list(range(0,61,3))
        for id,v,peak,_,frame,*samples in reader:
            xs=list(map(float,samples))
            assert len(xs)==21 and max(xs)==float(peak)==xs[int(frame)//3]
            data[id,int(v)]=float(peak),round(seconds(xs),4),int(frame)
    assert len(data)==105,(src,len(data))
    dst=dest/build/src.name;dst.parent.mkdir(exist_ok=True)
    if src!=dst:copyfile(src,dst)
    return data

def report(label,data):
    area,span,_=zip(*data)
    n=len(area)
    print(label,n,'peak avg/median/min/max',*[round(f(area),3) for f in (mean,median,min,max)],
          'seconds avg/median/min/max',*[round(f(span),3) for f in (mean,median,min,max)],
          'in range for peak',sum(8<=a<=12 for a in area),'for duration',sum(.6<=d<=.8 for d in span),
          'both',sum(8<=a<=12 and .6<=d<=.8 for a,d in zip(area,span)))
after=sys.argv[1] if len(sys.argv)>1 else 'release'
allrows=[];totals={'before20':[] ,after:[]}
for sky in (0,1):
    table={build:read(build,sky) for build in totals}
    for build,rows in table.items():
        report(build+' '+str(sky),rows.values());totals[build].extend(rows.values())
    for id,name in names.items():
        for v in range(3):
            old,new=(rows[id,v] for rows in table.values())
            allrows.append([name,id,v+1,['dark','bright'][sky],*old,*new])
for k,v in totals.items():report(k+' combined',v)
with (dest/'comparison.csv').open('w') as f:
    wr=csv.writer(f)
    wr.writerow(['name','id','version','sky']+[a+'_'+b for a in ['before','after'] for b in ['peak_pct','seconds_at_3pct','peak_tick']])
    wr.writerows(allrows)
