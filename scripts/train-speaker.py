"""Rebuild the tiny conditional next-word network for the hosted Worker.

Run from the project root with NumPy and scikit-learn. Original synthetic
utterances only. Order scenarios, private messages and menus are never training data.
"""
import json
from pathlib import Path
import numpy as np
from sklearn.neural_network import MLPClassifier

# Each training example conditions the next word on a preference and the previous
# two word tokens. At inference time a grammar masks invalid slot transitions.
examples = {
    "general": ["I would try DISH from SHOP", "My pick is DISH from SHOP", "Try DISH from SHOP"],
    "price": ["For your budget COMMA I would pick DISH from SHOP", "My pick for your budget is DISH from SHOP"],
    "speed": ["For a quick meal COMMA try DISH from SHOP", "For a short wait COMMA consider DISH from SHOP"],
    "heat": ["For something spicy COMMA try DISH from SHOP", "For a little heat COMMA I would try DISH from SHOP"],
    "group": ["For your group COMMA try DISH from SHOP", "For your group COMMA I would pick DISH from SHOP"],
    "sweet": ["For dessert COMMA try DISH from SHOP", "My dessert pick is DISH from SHOP"],
}
tails = ["PERIOD The total for COUNT is PRICE with an estimated arrival in ETA minutes PERIOD",
         "PERIOD The estimate is ETA minutes and the total for COUNT is PRICE PERIOD",
         "PERIOD Expect about ETA minutes for delivery and PRICE for COUNT PERIOD"]
rows=[]
for intent, phrases in examples.items():
    for intro in phrases:
        for tail in tails:
            tokens=["BEGIN","BEGIN"]+intro.split()+tail.split()+["END"]
            for i in range(2,len(tokens)):
                rows.append((intent,tokens[i-2],tokens[i-1],tokens[i]))
vocab=sorted({t for row in rows for t in row[1:]})
intents=list(examples)
x=np.zeros((len(rows),len(intents)+2*len(vocab)))
for i,(intent,a,b,c) in enumerate(rows):
    x[i,[intents.index(intent),len(intents)+vocab.index(a),len(intents)+len(vocab)+vocab.index(b)]]=1
net=MLPClassifier(hidden_layer_sizes=(28,),activation="tanh",random_state=902,solver="lbfgs",max_iter=600,alpha=.1)
net.fit(x,[r[-1] for r in rows])
serialize=lambda arrays:[v.round(6).tolist() for v in arrays]
model=dict(vocab=vocab,intents=intents,output=net.classes_.tolist(),weights=serialize(net.coefs_),
           bias=serialize(net.intercepts_),intros=examples,tails=tails)
Path("server/speaker.json").write_text(json.dumps(model,separators=(",",":"))+"\n")
print("Trained on",len(rows),"next-token examples")
