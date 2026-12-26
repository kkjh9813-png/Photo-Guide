import os,torch,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
from net import Net
LAB=open(HERE+'labels.txt',encoding='utf8').read().split('\n')
class Things(torch.nn.Module):
    def __init__(s,cls):
        super().__init__(); s.n=Net(HERE+'efficientdet-lite0.tflite'); s.register_buffer('an',torch.tensor(s.n.anchors.copy())); s.register_buffer('cls',torch.tensor(cls))
    def forward(s,image):
        box,sc=s.n.raw(image)
        sc=torch.index_select(sc[0],1,s.cls)            # 앱이 쓰는 물건만
        top,idx=torch.max(sc,1); v,k=torch.topk(top,60)
        b=torch.index_select(box[0],0,k); a=torch.index_select(s.an,0,k); c=torch.gather(idx,0,k)
        cy=b[:,0]*a[:,2]+a[:,0]; cx=b[:,1]*a[:,3]+a[:,1]; h=torch.exp(b[:,2])*a[:,2]; w=torch.exp(b[:,3])*a[:,3]
        return torch.stack([cx-w/2,cy-h/2,w,h,v,c.float()],1)
