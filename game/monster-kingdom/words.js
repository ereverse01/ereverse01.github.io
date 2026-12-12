'use strict';
/* 워드몬 킹덤 — 단어·조합 데이터 (시험판)
   W: 품사별 단어 [영어, 한국어]  v 동사 / n 명사 / a 형용사 / d 부사
   LETTER_W: 동사 첫 글자 빈도 가중치(영어 동사에서 흔한 순서 기준)
   PREPS: 전치사 아이템 [영어, 한국어]
   COLLOC: 합체 가능한 조합표 [재료1, 재료2, 표현, 뜻, 예문, 예문 뜻]  ← 사람이 검수할 표
   같은 철자는 품사가 달라도 한 번만 쓴다(조합 판정이 철자로 이뤄지기 때문). */
const W = {
  v: [
    ['ask','묻다'],['act','행동하다'],['add','더하다'],['agree','동의하다'],['allow','허락하다'],['arrive','도착하다'],['answer','대답하다'],
    ['begin','시작하다'],['bring','가져오다'],['build','짓다'],['buy','사다'],['borrow','빌리다'],['bake','굽다'],
    ['call','부르다'],['carry','나르다'],['catch','잡다'],['change','바꾸다'],['check','확인하다'],['choose','고르다'],['clean','청소하다'],['climb','오르다'],['close','닫다'],['come','오다'],['cook','요리하다'],['cut','자르다'],['count','세다'],['create','만들어 내다'],
    ['dance','춤추다'],['decide','결정하다'],['draw','그리다'],['drink','마시다'],['drive','운전하다'],['drop','떨어뜨리다'],['dig','파다'],['do','하다'],
    ['eat','먹다'],['enjoy','즐기다'],['enter','들어가다'],['explain','설명하다'],['explore','탐험하다'],['end','끝나다'],
    ['fall','떨어지다'],['feel','느끼다'],['fight','싸우다'],['find','찾다'],['finish','끝내다'],['fix','고치다'],['fly','날다'],['follow','따라가다'],['forget','잊다'],
    ['get','얻다'],['give','주다'],['go','가다'],['grow','자라다'],['guess','추측하다'],
    ['happen','일어나다'],['have','가지다'],['hear','들리다'],['help','돕다'],['hide','숨다'],['hit','치다'],['hold','잡고 있다'],['hope','바라다'],['hurry','서두르다'],
    ['imagine','상상하다'],['invite','초대하다'],
    ['jump','뛰다'],['join','함께하다'],
    ['keep','지키다'],['kick','차다'],['know','알다'],
    ['laugh','웃다'],['learn','배우다'],['leave','떠나다'],['listen','귀 기울이다'],['live','살다'],['look','보다'],['lose','잃다'],['love','사랑하다'],
    ['make','만들다'],['meet','만나다'],['miss','놓치다'],['move','움직이다'],
    ['need','필요하다'],['notice','알아차리다'],
    ['open','열다'],['order','주문하다'],
    ['pay','지불하다'],['pick','고르다'],['play','놀다'],['practice','연습하다'],['protect','보호하다'],['pull','당기다'],['push','밀다'],['put','놓다'],['pass','지나가다'],['plan','계획하다'],
    ['quit','그만두다'],
    ['reach','닿다'],['read','읽다'],['remember','기억하다'],['return','돌아오다'],['ride','타다'],['run','달리다'],['rest','쉬다'],['repeat','반복하다'],
    ['save','모으다'],['say','말하다'],['see','보다'],['sell','팔다'],['send','보내다'],['share','나누다'],['show','보여 주다'],['sing','노래하다'],['sit','앉다'],['sleep','자다'],['smile','미소 짓다'],['speak','말하다'],['spend','쓰다'],['stand','서다'],['start','시작하다'],['stay','머무르다'],['stop','멈추다'],['study','공부하다'],['swim','수영하다'],['solve','해결하다'],
    ['take','가져가다'],['talk','이야기하다'],['teach','가르치다'],['tell','말해 주다'],['think','생각하다'],['throw','던지다'],['touch','만지다'],['try','시도하다'],['turn','돌다'],['travel','여행하다'],
    ['use','사용하다'],['understand','이해하다'],
    ['visit','방문하다'],
    ['wait','기다리다'],['wake','깨다'],['walk','걷다'],['want','원하다'],['wash','씻다'],['watch','지켜보다'],['wear','입다'],['win','이기다'],['work','일하다'],['write','쓰다'],['worry','걱정하다']
  ],
  n: [
    ['decision','결정'],['mistake','실수'],['progress','진전'],['effort','노력'],['friend','친구'],['care','주의, 돌봄'],['shower','샤워'],['break','휴식'],['chance','기회'],['picture','사진, 그림'],
    ['breakfast','아침 식사'],['party','파티'],['homework','숙제'],['attention','관심'],['promise','약속'],['cold','감기'],['money','돈'],['time','시간'],['game','게임'],['truth','진실'],
    ['story','이야기'],['bike','자전거'],['shopping','쇼핑'],['question','질문'],['book','책'],['letter','편지'],['door','문'],['dinner','저녁 식사'],['song','노래'],['problem','문제'],
    ['lesson','교훈, 수업'],['bus','버스'],['rain','비'],['wind','바람'],['food','음식'],['price','가격'],['habit','습관'],['idea','생각'],['air','공기'],['noise','소음'],
    ['coffee','커피'],['building','건물'],['room','방'],
    ['apple','사과'],['water','물'],['house','집'],['school','학교'],['teacher','선생님'],['dog','개'],['cat','고양이'],['tree','나무'],['sky','하늘'],['sun','태양'],['moon','달'],['star','별'],['car','자동차'],['phone','전화기'],['music','음악'],['family','가족'],['city','도시'],['river','강'],['garden','정원'],['bird','새'],['flower','꽃'],['mountain','산'],['sea','바다'],['bread','빵']
  ],
  a: [
    ['heavy','무거운, 심한'],['strong','강한'],['fast','빠른'],['high','높은'],['low','낮은'],['bad','나쁜'],['good','좋은'],['fresh','신선한'],['loud','시끄러운'],['light','가벼운, 약한'],
    ['tall','키가 큰'],['dark','어두운'],['best','최고의'],['different','다른'],
    ['big','큰'],['small','작은'],['happy','행복한'],['sad','슬픈'],['kind','친절한'],['quiet','조용한'],['bright','밝은'],['warm','따뜻한'],['new','새로운'],['old','오래된'],['easy','쉬운'],['difficult','어려운'],['famous','유명한'],['brave','용감한'],['clever','영리한'],['hungry','배고픈'],['tired','피곤한'],['young','어린'],['beautiful','아름다운'],['funny','웃긴']
  ],
  d: [
    ['loudly','큰 소리로'],['carefully','조심스럽게'],['hard','열심히'],['quickly','빠르게'],['slowly','천천히'],['well','잘'],['strongly','강하게'],['completely','완전히'],
    ['always','항상'],['never','결코 ~않다'],['often','자주'],['sometimes','가끔'],['really','정말'],['very','매우'],['soon','곧'],['today','오늘'],['already','이미'],['together','함께'],['suddenly','갑자기'],['almost','거의'],['easily','쉽게'],['gently','부드럽게']
  ]
};
const LETTER_W = {a:8,b:6,c:10,d:6,e:5,f:5,g:3.5,h:3.5,i:2,j:1,k:2,l:4,m:4,n:1.5,o:2,p:9,q:.4,r:8,s:11,t:6,u:2,v:1,w:4};
const PREPS = [['up','위로'],['down','아래로'],['on','붙어서, 켜서'],['off','떨어져, 꺼서'],['out','밖으로']];
const COLLOC = [
  // 동사 + 명사
  ['make','decision','make a decision','결정을 내리다','I need to make a decision.','나는 결정을 내려야 해.'],
  ['make','mistake','make a mistake','실수하다','Everyone makes a mistake.','누구나 실수를 해.'],
  ['make','progress','make progress','진전을 보이다','You are making progress.','너는 나아지고 있어.'],
  ['make','effort','make an effort','노력하다','Please make an effort.','노력해 주세요.'],
  ['make','friend','make friends','친구를 사귀다','She makes friends easily.','그녀는 친구를 쉽게 사귄다.'],
  ['take','care','take care','조심하다, 몸조심하다','Take care on the road.','길 조심해.'],
  ['take','shower','take a shower','샤워하다','I take a shower every morning.','나는 매일 아침 샤워한다.'],
  ['take','break','take a break','잠시 쉬다','Let\'s take a break.','잠깐 쉬자.'],
  ['take','chance','take a chance','기회를 잡다, 모험하다','Take a chance and try it.','한번 모험해 봐.'],
  ['take','picture','take a picture','사진을 찍다','Can you take a picture?','사진 좀 찍어 줄래?'],
  ['have','breakfast','have breakfast','아침을 먹다','I have breakfast at seven.','나는 7시에 아침을 먹는다.'],
  ['have','party','have a party','파티를 열다','We will have a party.','우리는 파티를 열 거야.'],
  ['do','homework','do homework','숙제를 하다','I do homework after school.','나는 방과 후에 숙제를 한다.'],
  ['pay','attention','pay attention','주의를 기울이다','Pay attention in class.','수업에 집중해.'],
  ['keep','promise','keep a promise','약속을 지키다','He always keeps a promise.','그는 항상 약속을 지킨다.'],
  ['catch','cold','catch a cold','감기에 걸리다','I caught a cold.','나는 감기에 걸렸다.'],
  ['save','money','save money','돈을 모으다','I save money every week.','나는 매주 돈을 모은다.'],
  ['spend','time','spend time','시간을 보내다','I spend time with my family.','나는 가족과 시간을 보낸다.'],
  ['play','game','play a game','게임을 하다','Let\'s play a game.','게임하자.'],
  ['tell','truth','tell the truth','진실을 말하다','Please tell the truth.','사실대로 말해 줘.'],
  ['tell','story','tell a story','이야기를 들려주다','Grandma tells a story.','할머니가 이야기를 들려주신다.'],
  ['ride','bike','ride a bike','자전거를 타다','I ride a bike to school.','나는 자전거를 타고 등교한다.'],
  ['go','shopping','go shopping','쇼핑하러 가다','We go shopping on Sundays.','우리는 일요일마다 쇼핑하러 간다.'],
  ['ask','question','ask a question','질문하다','May I ask a question?','질문해도 될까요?'],
  ['answer','question','answer a question','질문에 답하다','Please answer the question.','질문에 답해 주세요.'],
  ['draw','picture','draw a picture','그림을 그리다','She draws a picture.','그녀는 그림을 그린다.'],
  ['read','book','read a book','책을 읽다','I read a book every night.','나는 밤마다 책을 읽는다.'],
  ['write','letter','write a letter','편지를 쓰다','He writes a letter to me.','그는 나에게 편지를 쓴다.'],
  ['open','door','open the door','문을 열다','Open the door, please.','문 좀 열어 주세요.'],
  ['close','door','close the door','문을 닫다','Close the door, please.','문 좀 닫아 주세요.'],
  ['cook','dinner','cook dinner','저녁을 요리하다','Dad cooks dinner.','아빠가 저녁을 요리하신다.'],
  ['sing','song','sing a song','노래를 부르다','Let\'s sing a song.','노래 부르자.'],
  ['win','game','win a game','경기에서 이기다','We won the game.','우리가 경기에서 이겼다.'],
  ['lose','game','lose a game','경기에서 지다','They lost the game.','그들이 경기에서 졌다.'],
  ['solve','problem','solve a problem','문제를 해결하다','We can solve the problem.','우리는 문제를 해결할 수 있어.'],
  ['learn','lesson','learn a lesson','교훈을 얻다','I learned a lesson.','나는 교훈을 얻었다.'],
  ['miss','bus','miss the bus','버스를 놓치다','I missed the bus.','나는 버스를 놓쳤다.'],
  ['catch','bus','catch the bus','버스를 (잡아) 타다','Catch the bus at eight.','8시에 버스를 타.'],
  // 형용사 + 명사
  ['heavy','rain','heavy rain','폭우','There was heavy rain.','폭우가 내렸다.'],
  ['light','rain','light rain','가랑비','Light rain fell all day.','하루 종일 가랑비가 내렸다.'],
  ['strong','wind','strong wind','강풍','A strong wind blew.','강풍이 불었다.'],
  ['strong','coffee','strong coffee','진한 커피','I like strong coffee.','나는 진한 커피를 좋아해.'],
  ['fast','food','fast food','패스트푸드','Fast food is quick.','패스트푸드는 빠르다.'],
  ['high','price','high price','높은 가격','The price is too high.','가격이 너무 높다.'],
  ['bad','habit','bad habit','나쁜 습관','Biting nails is a bad habit.','손톱을 물어뜯는 건 나쁜 습관이야.'],
  ['good','idea','good idea','좋은 생각','That is a good idea.','좋은 생각이야.'],
  ['fresh','air','fresh air','신선한 공기','Let\'s get some fresh air.','신선한 공기를 마시자.'],
  ['loud','noise','loud noise','큰 소음','I heard a loud noise.','나는 큰 소음을 들었다.'],
  ['tall','building','tall building','높은 건물','That is a tall building.','저건 높은 건물이야.'],
  ['dark','room','dark room','어두운 방','The room is dark.','방이 어둡다.'],
  ['best','friend','best friend','가장 친한 친구','She is my best friend.','그녀는 내 가장 친한 친구야.'],
  // 동사 + 부사
  ['speak','loudly','speak loudly','큰 소리로 말하다','Please don\'t speak loudly.','큰 소리로 말하지 마세요.'],
  ['listen','carefully','listen carefully','주의 깊게 듣다','Listen carefully.','잘 들어 봐.'],
  ['work','hard','work hard','열심히 일하다','He works hard.','그는 열심히 일한다.'],
  ['run','quickly','run quickly','빠르게 달리다','She runs quickly.','그녀는 빠르게 달린다.'],
  ['walk','slowly','walk slowly','천천히 걷다','Walk slowly, please.','천천히 걸어 주세요.'],
  ['sleep','well','sleep well','잘 자다','I sleep well at night.','나는 밤에 잘 잔다.'],
  ['agree','strongly','strongly agree','강하게 동의하다','I strongly agree.','나는 적극 동의해.'],
  // 부사 + 형용사
  ['completely','different','completely different','완전히 다른','They are completely different.','그들은 완전히 달라.'],
  // 동사 + 전치사 아이템 (구동사)
  ['give','up','give up','포기하다','Never give up.','절대 포기하지 마.'],
  ['get','up','get up','일어나다','I get up at six.','나는 6시에 일어난다.'],
  ['wake','up','wake up','잠에서 깨다','Wake up, it is late.','일어나, 늦었어.'],
  ['stand','up','stand up','일어서다','Please stand up.','일어나 주세요.'],
  ['sit','down','sit down','앉다','Sit down, please.','앉아 주세요.'],
  ['put','on','put on','입다, 착용하다','Put on your coat.','코트를 입어.'],
  ['take','off','take off','벗다, 이륙하다','Take off your shoes.','신발을 벗어.'],
  ['turn','on','turn on','켜다','Turn on the light.','불을 켜.'],
  ['turn','off','turn off','끄다','Turn off the TV.','TV를 꺼.'],
  ['go','out','go out','나가다','Let\'s go out.','나가자.'],
  ['run','out','run out','다 떨어지다','We ran out of milk.','우유가 다 떨어졌어.'],
  ['look','up','look up','찾아보다','Look up the word.','그 단어를 찾아봐.'],
  ['pick','up','pick up','집어 들다','Pick up the ball.','공을 집어 들어.'],
  ['show','up','show up','나타나다','He didn\'t show up.','그는 나타나지 않았다.']
];
if (typeof module !== 'undefined') module.exports = { W, LETTER_W, PREPS, COLLOC };
