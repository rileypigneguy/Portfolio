import cv2,numpy as np,onnxruntime as ort
im=cv2.imread('/tmp/dj/ph/big37359494.jpg');h,w=im.shape[:2]
x=cv2.resize(im[:,:,::-1],(1024,1024)).astype(np.float32);x=x/x.max()-.5
s=ort.InferenceSession('/tmp/dj/isnet.onnx');m=s.run(None,{s.get_inputs()[0].name:x.transpose(2,0,1)[None]})[0][0,0]
m=(m-m.min())/(m.max()-m.min());m=cv2.resize(m,(w,h),interpolation=cv2.INTER_CUBIC).clip(0,1)
cv2.imwrite('/tmp/dj/mask.png',(m*255).astype(np.uint8))
v=np.hstack([cv2.resize(im,(600,900)),cv2.cvtColor(cv2.resize((m*255).astype(np.uint8),(600,900)),cv2.COLOR_GRAY2BGR)]);cv2.imwrite('/tmp/dj/v.jpg',v)
