import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
# Stable field keys are scoped by layout and nesting, so repeaters never collide.
def field(scope,name,label=None,kind='text',**extra):
    return dict(key='field_tmgl_pb_'+scope+'_'+name,name=name,label=label or name.replace('_',' ').title(),type=kind,**extra)
def f(scope,name,kind='text',**extra):
    if kind == 'url':
        kind = 'text'
        extra.setdefault('instructions', 'HTTP(S) URL, local path starting with /, or #anchor.')
    return field(scope,name,kind=kind,**extra)
def image(scope,name='image'):
    return f(scope,name,'group',sub_fields=[f(scope+'_'+name,'url','image',return_format='url',preview_size='medium',library='all'),f(scope+'_'+name,'alt',instructions='Describe the image for screen readers.'),f(scope+'_'+name,'caption')])
def cta(scope,name='cta'):
    return f(scope,name,'group',sub_fields=[f(scope+'_'+name,'label'),f(scope+'_'+name,'url','url')])
def repeater(scope,name,children,**extra): return f(scope,name,'repeater',layout='block',button_label='Add item',sub_fields=children,**extra)
def visual(scope,name='image'): return f(scope,name,'image',return_format='url',preview_size='medium',library='all')
def items(scope):
    s=scope+'_items'
    return repeater(scope,'items',[f(s,'title'),f(s,'description','textarea'),visual(s),f(s,'url','url'),f(s,'label')])
sources={'posts':'News','featured_stories':'Featured stories','event':'WordPress events','thematic-pages':'Thematic pages','dimensions':'Dimensions','rss':'Recent literature reviews (RSS)','evidence_maps':'Evidence maps','journals':'Journals','multimedia':'Multimedia','lis':'Databases and repositories (LIS)','direve':'Events (DIREVE)','regulations':'Regulations and policies','global_summit':'Global Summit'}
wp=['posts','featured_stories','event','thematic-pages','dimensions']; repos=['evidence_maps','journals','multimedia','lis','direve','regulations','global_summit']
def cond(scope,values): return [[dict(field='field_tmgl_pb_'+scope+'_information_source',operator='==',value=v)] for v in values]
def collection(scope):
    out=[f(scope,'information_source','select',choices=sources,default_value='posts',return_format='value',required=1),f(scope,'card_amount','number',default_value=3,min=1,max=24),f(scope,'cards_layout','select',choices={'grid':'Grid','carousel':'Carousel','featured':'Featured'},default_value='grid',return_format='value'),f(scope,'language',instructions='Optional language code. Empty inherits the page language.'),f(scope,'region',instructions='Optional WordPress instance slug. Empty inherits the page region.',conditional_logic=cond(scope,wp)),f(scope,'country',instructions='Optional country taxonomy slug. Empty inherits the page country.',conditional_logic=cond(scope,wp))]
    for name in ['tags','categories','selected_ids']:
        out.append(repeater(scope,name,[f(scope+'_'+name,'id','number',min=1,required=1)],conditional_logic=cond(scope,wp)))
    out += [f(scope,'order','select',choices={'desc':'Descending','asc':'Ascending'},default_value='desc',return_format='value',conditional_logic=cond(scope,wp)),f(scope,'orderby','select',choices={'date':'Date','title':'Title','include':'Selection order (requires selected IDs)'},default_value='date',return_format='value',conditional_logic=cond(scope,wp)),repeater(scope,'filters',[f(scope+'_filters','parameter',required=1,instructions='Use a filter supported by the selected TMGL source.'),f(scope+'_filters','query',required=1)],conditional_logic=cond(scope,repos)),f(scope,'rss_query',conditional_logic=cond(scope,['rss'])),f(scope,'filter_rss','textarea',instructions='Saved query string, matching the existing TMGL RSS strategy. Empty inherits the supplied page RSS filter.',conditional_logic=cond(scope,['rss'])),cta(scope)]
    if scope=='multi_card_block':
        out += [f(scope,'cards_columns','select',choices={'1':'One','2':'Two','3':'Three','4':'Four'},default_value='3',return_format='value'),f(scope,'section_layout','select',choices={'standard':'Standard','sidebar_carousel':'Text on the left + carousel on the right'},default_value='standard',return_format='value'),f(scope,'background_color','color_picker',instructions='Optional section background color.')]
    if scope=='single_card_block':
        out=[v for v in out if v['name'] not in ['card_amount','cards_layout','cards_columns']]
    return out
names={'hero':'Hero / banner','infographic':'Infographic','feature_cards':'Feature cards','multi_card_block':'Multiple cards','single_card_block':'Single card','testimonials':'Testimonials','engagement_panel':'Engagement panel','html_block':'HTML / CSS','impact_data':'Impact data','story_header':'Story header','byline':'Byline','story_section':'Story section','video':'Video','story_image':'Story image','story_gallery':'Story gallery','text_section':'Text / About + optional disclaimer','resources':'Resources (manual tiles)','html_embed':'HTML / embed (analytics)','events_banner':'Events-style editorial banner','related_videos':'Related videos (curated)'}
names.update({
    'guide_intro':'Guide introduction + disclaimer', 'guide_index':'Sticky section index',
    'guide_steps':'Numbered methodology cards', 'guide_contact':'Contact callout',
    'guide_matrix':'Illustrated matrix + reading notes', 'guide_resources':'Resource columns',
})
layouts={}
for name,label in names.items():
    s=name
    common=[f(s,'anchor',instructions='Optional unique anchor: letters, numbers, underscores and hyphens; start with a letter.'),f(s,'title'),f(s,'description','textarea')]
    children=[]
    if name=='hero':
        common[2]['label']='Subtitle / description'
        children=[f(s,'hero_layout','select',choices={'standard':'Standard hero','compact_search':'Compact hero with iAHx search'},default_value='standard',return_format='value'),visual(s,'background_image'),visual(s),repeater(s,'ctas',[f(s+'_ctas','label'),f(s+'_ctas','url','url')])]
        search_condition=[[dict(field='field_tmgl_pb_hero_hero_layout',operator='==',value='compact_search')]]
        children += [f(s,'hero_height','number',min=240,max=600,default_value=360,conditional_logic=search_condition),f(s,'search_url','url',instructions='Optional iAHx search URL. Empty uses the TMGL BASE_SEARCH_URL. Existing URL parameters are preserved.',conditional_logic=search_condition),f(s,'search_query',instructions='Optional fixed query combined with the user search using AND.',conditional_logic=search_condition),repeater(s,'search_links',[f(s+'_search_links','label'),f(s+'_search_links','url','url')],instructions='Links below search. Empty uses Advanced search and Subject Headings.',conditional_logic=search_condition)]
    elif name=='infographic': children=[image(s),f(s,'component_layout','select',choices={'full':'Full width','image-left':'Align left','image-right':'Align right'},default_value='full',return_format='value'),repeater(s,'hotspots',[f(s+'_hotspots','label',required=1),f(s+'_hotspots','description','textarea'),f(s+'_hotspots','url','url'),f(s+'_hotspots','x','number',min=0,max=100,step='any',required=1,instructions='Horizontal coordinate as a percentage of image width.'),f(s+'_hotspots','y','number',min=0,max=100,step='any',required=1,instructions='Vertical coordinate as a percentage of image height.')])]
    elif name=='feature_cards': children=[items(s)]
    elif name in ['multi_card_block','single_card_block']: children=collection(s)
    elif name=='testimonials': children=[repeater(s,'items',[f(s+'_items','quote','textarea'),f(s+'_items','author'),f(s+'_items','role'),visual(s+'_items')]),cta(s)]
    elif name=='engagement_panel': children=[items(s),visual(s),f(s,'background_color','color_picker',default_value='#006CB0'),cta(s)]
    elif name=='html_block': children=[f(s,'html_content','textarea',instructions='Rendered inside an isolated iframe. Scripts, forms and embedded frames are disabled.'),f(s,'css_content','textarea'),f(s,'frame_height','number',default_value=500,min=100,max=5000)]
    elif name=='impact_data': children=[repeater(s,'items',[f(s+'_items','value'),f(s+'_items','label'),f(s+'_items','description','textarea')])]
    elif name=='story_header': children=[f(s,'subtitle'),repeater(s,'tags',[f(s+'_tags','label')])]
    elif name=='byline': children=[f(s,'author')]
    elif name=='story_section': children=[f(s,'content','wysiwyg',tabs='all',toolbar='basic',media_upload=1)]
    elif name=='video': children=[f(s,'video_url','url',instructions='YouTube, Vimeo or a direct MP4, WebM or Ogg video URL.'),visual(s,'poster')]
    elif name=='story_image': children=[image(s)]
    elif name=='text_section': children=[f(s,'content','textarea',instructions='Plain text. Separate paragraphs with blank lines.'),f(s,'disclaimer_title',default_value='Disclaimer'),f(s,'disclaimer','textarea',instructions='Optional. Empty hides the disclaimer panel.')]
    elif name=='resources': children=[repeater(s,'items',[f(s+'_items','title'),visual(s+'_items'),f(s+'_items','url','url')])]
    elif name=='html_embed':
        common=[f(s,'title')]
        children=[f(s,'html_content','textarea',instructions='Paste the iframe embed HTML. HTTPS iframe src, title and height are used. Inline script tags are not executed; use an iframe version of the dashboard embed.')]
    elif name=='events_banner': children=[visual(s,'background_image'),f(s,'eyebrow'),f(s,'theme','select',choices={'light':'Light overlay / dark text','dark':'Dark overlay / light text'},default_value='light',return_format='value'),cta(s),f(s,'open_new_tab','true_false',ui=1,default_value=1)]
    elif name=='related_videos': children=[repeater(s,'items',[f(s+'_items','title'),f(s+'_items','url','url'),visual(s+'_items')],max=3,instructions='One featured video and up to two side videos. Empty hides the entire block.'),cta(s),f(s,'background_color','color_picker')]
    elif name=='guide_intro':
        children=[f(s,'eyebrow'),repeater(s,'breadcrumbs',[f(s+'_breadcrumbs','label'),f(s+'_breadcrumbs','url','url')]),cta(s),f(s,'aside_title'),f(s,'aside_text','textarea')]
    elif name=='guide_index':
        common=[f(s,'title',default_value='On this page')]
        children=[repeater(s,'sections',[f(s+'_sections','target',instructions='Anchor of a following section, without #.'),f(s+'_sections','label')],instructions='Optional. Leave empty to list all following sections with a title and anchor.')]
    elif name=='guide_steps':
        children=[repeater(s,'steps',[f(s+'_steps','title'),f(s+'_steps','body','textarea')])]
    elif name=='guide_contact':
        children=[f(s,'panel_title'),cta(s)]
    elif name=='guide_matrix':
        children=[f(s,'row_heading'),repeater(s,'columns',[f(s+'_columns','label')]),
                  repeater(s,'rows',[f(s+'_rows','label'),repeater(s+'_rows','cells',[f(s+'_cells','label'),f(s+'_cells','bubble','select',choices={'none':'None','small':'Small','medium':'Medium','large':'Large'},default_value='none',return_format='value')])]),
                  f(s,'caption'),cta(s),f(s,'notes_title'),repeater(s,'notes',[f(s+'_notes','lead'),f(s+'_notes','body','textarea')])]
    elif name=='guide_resources':
        children=[repeater(s,'columns',[f(s+'_columns','title'),f(s+'_columns','body','textarea'),repeater(s+'_columns','links',[f(s+'_links','label'),f(s+'_links','url','url')])]),f(s,'closing','textarea')]
    elif name=='story_gallery': children=[repeater(s,'images',[f(s+'_images','url','image',return_format='url',preview_size='medium',library='all'),f(s+'_images','alt'),f(s+'_images','caption')])]
    layouts['layout_tmgl_pb_'+name]=dict(key='layout_tmgl_pb_'+name,name=name,label=label,display='block',sub_fields=common+children,min='',max='')
# Keep the editor's original field keys when registering the thematic layouts via the plugin.
thematic_group=json.loads((root/'wordpress/tmgl-acf-tematico.json').read_text())[0]
thematic_layouts=next(field['layouts'] for field in thematic_group['fields'] if field['name']=='page_components')
for key, layout in thematic_layouts.items():
    if layout['name'] in ('regional_context', 'country_profiles'):
        layouts[key]=layout
    elif layout['name']=='feature_cards':
        layouts[key]['sub_fields'].extend(field for field in layout['sub_fields'] if field['name'] in ('section_label','thematic_style'))
group=dict(key='group_tmgl_page_builder',title='TMGL Page Builder (optional)',fields=[f('editor','tmgl_builder_enabled','true_false',label='Enable block composition',ui=1,default_value=0,instructions='For published pages in the global WordPress, enables /portal/<page-slug>. Add and drag components below to set their display order. Existing page URLs and other templates remain unchanged.'),f('editor','page_components','flexible_content',label='Page components',layouts=layouts,button_label='Add component',conditional_logic=[[dict(field='field_tmgl_pb_editor_tmgl_builder_enabled',operator='==',value='1')]])],location=[[dict(param='post_type',operator='==',value=t)] for t in ['portal','page','post','featured_stories','countries','dimensions','thematic-pages']],menu_order=30,position='normal',style='default',label_placement='top',instruction_placement='label',active=True,show_in_rest=1,description='Standalone TMGL page builder. No current template is replaced.')
(root/'wordpress/tmgl-page-builder/group_tmgl_page_builder.json').write_text(json.dumps(group,indent=2,ensure_ascii=False)+'\n')
# ACF Tools > Import expects a list of field groups.
(root/'wordpress/tmgl-page-builder/acf-import.json').write_text(json.dumps([group],indent=2,ensure_ascii=False)+'\n')

(root/'wordpress/tmgl-page-builder/tmgl-acf-page-builder.json').write_text(json.dumps([group],indent=2,ensure_ascii=False)+'\n')
