import plistlib, uuid, urllib.parse, sys
OBJ = '￼'
U = lambda: str(uuid.uuid4()).upper()
def out(uid, name): return {'OutputUUID': uid, 'OutputName': name, 'Type': 'ActionOutput'}
def tok(parts):
    s, att = '', {}
    for p in parts:
        if isinstance(p, str): s += p
        else: att['{%d, 1}' % len(s)] = p; s += OBJ
    return {'Value': {'string': s, 'attachmentsByRange': att}, 'WFSerializationType': 'WFTextTokenString'}
def var(o): return {'Value': o, 'WFSerializationType': 'WFTextTokenAttachment'}
def dictv(pairs):
    return {'Value': {'WFDictionaryFieldValueItems': [{'WFItemType': 0, 'WFKey': tok([k]), 'WFValue': tok(v if isinstance(v, list) else [v])} for k, v in pairs]}, 'WFSerializationType': 'WFDictionaryFieldValue'}
def act(ident, params): return {'WFWorkflowActionIdentifier': 'is.workflow.actions.' + ident, 'WFWorkflowActionParameters': params}
APPKEY = '9wwhq5jwa3tjcf4'
QUESTION = 'Schlüssel aus der Einkaufs-App einfügen (Einstellungen › Siri und Watch › Schlüssel kopieren)'

def token_actions():
    K, T, A = U(), U(), U()
    acts = [
        act('gettext', {'UUID': K, 'WFTextActionText': ''}),
        act('downloadurl', {'UUID': T, 'WFURL': 'https://api.dropboxapi.com/oauth2/token', 'WFHTTPMethod': 'POST', 'WFHTTPBodyType': 'Form',
            'WFFormValues': dictv([('grant_type', 'refresh_token'), ('refresh_token', [out(K, 'Text')]), ('client_id', APPKEY)])}),
        act('getvalueforkey', {'UUID': A, 'WFDictionaryKey': 'access_token', 'WFInput': var(out(T, 'Inhalte der URL'))}),
    ]
    return acts, A

def upload(path, body_uuid, body_name):
    arg = '{"path":"%s","mode":"add","autorename":true}' % path
    return act('downloadurl', {'UUID': U(), 'WFURL': 'https://content.dropboxapi.com/2/files/upload', 'WFHTTPMethod': 'POST', 'WFHTTPBodyType': 'File',
        'WFHTTPHeaders': dictv([('Authorization', ['Bearer ', out(A_ref[0], 'Wörterbuchwert')]), ('Dropbox-API-Arg', arg), ('Content-Type', 'application/octet-stream')]),
        'WFRequestVariable': var(out(body_uuid, body_name))})
A_ref = [None]

def wf(actions, color, glyph, watch=True):
    return {'WFWorkflowClientVersion': '2302.0.4', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900',
        'WFWorkflowIcon': {'WFWorkflowIconStartColor': color, 'WFWorkflowIconGlyphNumber': glyph},
        'WFWorkflowTypes': ['Watch'] if watch else [], 'WFWorkflowInputContentItemClasses': ['WFStringContentItem'],
        'WFWorkflowHasShortcutInputVariables': False, 'WFWorkflowOutputContentItemClasses': [],
        'WFWorkflowImportQuestions': [{'ActionIndex': 0, 'Category': 'Parameter', 'DefaultValue': '', 'ParameterKey': 'WFTextActionText', 'Text': QUESTION}],
        'WFWorkflowActions': actions}

# 1) Einkauf: eintragen
acts, A = token_actions(); A_ref[0] = A
Q = U()
acts.insert(1, act('ask', {'UUID': Q, 'WFAskActionPrompt': 'Was fehlt?', 'WFInputType': 'Text'}))
acts.append(upload('/einkauf-eingang/siri.txt', Q, 'Eingabe'))
acts.append(act('showresult', {'Text': tok(['Steht drauf: ', out(Q, 'Eingabe')])}))
plistlib.dump(wf(acts, 463140863, 59446), open(sys.argv[1] + '/Einkauf-unsigniert.shortcut', 'wb'), fmt=plistlib.FMT_BINARY)

# 2) Einkauf abhaken
acts, A = token_actions(); A_ref[0] = A
D, S, C, J, X, L, LK, RS, NM, G = U(), U(), U(), U(), U(), U(), U(), U(), U(), U()
arg = urllib.parse.quote('{"path":"/einkauf-offen.txt"}', safe='')
acts += [
    act('downloadurl', {'UUID': L, 'WFURL': 'https://api.dropboxapi.com/2/files/list_folder', 'WFHTTPMethod': 'POST', 'WFHTTPBodyType': 'JSON',
        'WFHTTPHeaders': dictv([('Authorization', ['Bearer ', out(A, 'Wörterbuchwert')])]),
        'WFJSONValues': dictv([('path', '/einkauf-offen')])}),
    act('getvalueforkey', {'UUID': LK, 'WFDictionaryKey': 'entries', 'WFInput': var(out(L, 'Inhalte der URL'))}),
    act('repeat.each', {'UUID': RS, 'GroupingIdentifier': G, 'WFControlFlowMode': 0, 'WFInput': var(out(LK, 'Wörterbuchwert'))}),
    act('getvalueforkey', {'UUID': NM, 'WFDictionaryKey': 'name', 'WFInput': var({'Type': 'Variable', 'VariableName': 'Repeat Item'})}),
    act('repeat.each', {'UUID': S, 'GroupingIdentifier': G, 'WFControlFlowMode': 2}),
    act('choosefromlist', {'UUID': C, 'WFInput': var(out(S, 'Wiederholungsergebnisse')), 'WFChooseFromListActionPrompt': 'Was liegt im Wagen?', 'WFChooseFromListActionSelectMultiple': True}),
    act('text.combine', {'UUID': J, 'WFTextSeparator': 'New Lines', 'text': var(out(C, 'Ausgewähltes Objekt'))}),
    upload('/einkauf-eingang/abgehakt.txt', J, 'Kombinierter Text'),
    act('showresult', {'Text': tok(['Im Wagen: ', out(J, 'Kombinierter Text')])}),
]
plistlib.dump(wf(acts, 4282601983, 59511), open(sys.argv[1] + '/Einkauf-abhaken-3-unsigniert.shortcut', 'wb'), fmt=plistlib.FMT_BINARY)
print('ok')
