// Compact reference samples are prepared once from the school's four exercise images.
// Only internal image relationships are decoded. No student byte is used as a URL.
import {one} from './cbt-core.js?v=2';
const samples={
  "pic1.jpg":{"sha":"e0a3cd1b05a551b4b0b36fcd4a0a79f14a3c355f8a84190af650a15fb9f5b97c","full":"gpKNpLevoLSqqr22t8vEuc7Ht8rE0uXmp7S0oqSnUlpepqlDmqxihaqcvdfYo7y/RlleMUNLR15gM0RFcX53kaCYk5+VgIyCcXltXGNaaG9nxNfZtMbEn6aYeHVxpZ9+uLVXu7GfzMK5t7ayfYSDY3BxSFVWTFlaMTEtOzw4SUpFWFtXOz5AGBgcQkFAvs/SzuTlp62YooqDqZOJq52SrZyTyr20zMK5ysO5xsG6tLGsrKimJSYoOkdJUmFia21nQDwyKiMgNz5FuMrM1+7uvs3Lsri4k5COlomCqpqSxLWsy761y8C3wLOqurCmubCpJi0sP1JUaGtmeHRnZ2tihZmarsjIyeLh0evp1+7uzubko6KcnJONlIF4p5KIt6iewLSqxryyuqyksaWeJSgpPUVGcHRvorOuutbTwt7czObkzejm1e7t0+zrwtPQlo2EjHtzhGpgiWxgmoN2qJiLsqecvrWqwLOrPEVJiaOkutnXxuTizejnyOHfx+Df1u7u2fHwzeflvcfDiXlwel9Wb1BHcVNKeFZIh2pbloF0no+DtKmgsc/OvNvZyebk0Oroyublx+Lg0+3r2/Pzzejm0+zrrrKtcFlRYUdAm52blYSDel1caEQ8fFlLhGpdkX51u9nXuNfUwuHfyebkyOTj1e7t1+/u0+zryOPiyuTikJGPbFdTn5OMwLqztKWcvKyiuKifo42Gg2JafF9UrsrKwtzby+jmzeno0u3r1u7t1u7tx+LhzOblwNXVoJiYoo+Fp5WLqJmPnYd9qJGIuqqiwLKpw7attKabnLm4ss3LutXU0u3r1O7s0uvqy+Xkx+Ti1Orrs7/AiHp7iXJoiXNpiHRphWxhiGtenYd7rJyStKadtaeestDNtM/Ny+jlwNzbxeDgy+XkxN/e1O3t2fHxn7KzbnR0XFRUWE9Na1xWcl5WeWNYh29hkX1vmol/pZaPo8HCxuPizuvpwt/eutbWutbWuNXUzejo1vDwp7/A0Ofnq8C/MTM4QUBCOzg7NzI1WlBLfWleg2tejHZtboeHjaWmrcjJyufm0OzrxODerMfGvtvbwd3dpL2+0erq1O3sR1BVdoCBV1pcMTE0NDAyW1BHc2BXemFWYnd4eY6OiZ6fl66ur8fIyuXl0Ovpw97ct9LSobq6wd/fxeLhaHl8vdbWtMvLYGptVVxeQ0A/XVNPa1dOUV5ebYCBgZSTiJqajZ6emaytt8/Q0+zszOTks83LvNrZvdvbfpOVt9LSvtralKmrr8rJl62tWlpbT0M/MzQxTVBQcn9/gI+Ph5aWipmZjp6dnK6vw9rb2O/w0uvqu9bVkaantNDQtdLRnbi4rsvLvNnad4OIKx8hPD07RERAVVZUZGVjfYSEh5KRipaWjpmZkp+foLCyxdze3fPz0+3su9TTqsXFnbi3rszNrMvMkqisJxweOD07EQ0NMy8wXlxXYl1VbmxlgoeFiZORjpiXkZyblaCgoa6wtsnL0+nr2vHxyOTivNrZqcjHnbm6X2ZpUFtZCgUFCAEAGQ8PPzUyYVlQa2NXdnFpiI2LjpaVkZqZlZyblp6emKOjpbO1uMvOyuTl0vHwutvanLa6","detail":null},
  "logo1.jpg":{"sha":"809061cc331e5948c447ad2d58077fce78f1943b7af3c88918844064f2e69bcb","full":"fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx9dXV3a2ttd3d5e3t9fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+d3d5MTU3CxETODs8dHR2fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+XmFkCkVbAWeMBzhLHR4fdHR2fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+e3t9LTxCD3KXOZa9FnGUREhKYGBhfHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+d3d5G05hVaLEoM3nb5yweXx9UlJSfHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+cXJ0G2qHi8Pgn73NUUw2oaCcU1RUe3t9fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+bXBzI3iYpNHsf5CSTD4WaWFPVFVVfHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+e3t9e3t9Z25yQouqpM3mZmxgRjcPSj4eX19heHh6eXl7eHh6eXl7eXl7eHh6eHh6eHh6eXl7eXl7e3t9e3t9bm5vV15jVJa0ocjfREIxJx4JIx8PWFhZNjY2UlJTNDU2T09QRUVGQUJCNDU1Pz9ASUlKOzs8c3N0d3d5ExQRKTE0VZazkbHCLi0aExsGHi4KFxwRITQMCBISAyk3DxodCxccAxMZAh4oDSIqERsfCBohXV1eZGRmIzgGGjIMUpWud5KQMjoTNFMQS3gWIjYLTn0XHEAkAXCWAyEsAT1TATRGAGmPBUVdBDFBBEliSk5QY2NlO2AGarkGSJSVaJdOM0QON1kQQmsTM1IQFyILGDcgAVZ0AhghAF+CATdKAVFvAURcAU5pBFx9R1FVdHR2L0gLgNsCYaobWJQMNE8MOl0RS3kWP2UTJiwfBRoeAhskARwmATpQATtRAU5rAUJbAVBtBFh3U1RVe3t9Q0o7YqMEfNUEbKU3PFseSXUVQ2sUOFoRITQNHkYpAkliAiAsAT9WATdLAFFuAUtnATBCBVNvXFxefHx+bGxuJi4cPm8SXZqLKD4cGysMTn4WIDILTHsXFTIgAlVzAxwmAT9WATtRAUplBEdhDRQXB0RaXV1ffHx+fHx+bm5wKTAzC0tgCRkbDCcqEhgMIyYgFRwNICAfAzJEKi4wFRwfByo3DhYaEEJVWFteD0ddXV1ffHx+fHx+fHx+cnJ0GyQpBiMuGB4gXFxeb29xWFhZa2ttCxogcHJ0Wl1gFyImUVVYHCowbG5wFygvYGBhfHx+fHx+fHx+e3t9ZGRlRERFaWlrfHx+fHx+fHx+enp8QkJDdnZ4cXFzT09QampsRkZIc3N1QkJEcnJ0fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+fHx+","detail":null},
  "pic4.jpg":{"sha":"9b988bfc5ef41666cac5d6b962882f953c3e6628d291dd4372a9a51dbe7b844b","full":"/vv6/vv6/Pn39PHw/fr5/vv6/vv6/vv6//v6//v6//v6/Pr5/vv7/vv7/vr6/Pb3/Pv6/vv7/vv6/Pn4+ff20cjC1aF+v8C1+fr6///////+/fz6//v6//v6/vv63NPUoIKD3c7X6OHst7SxYKxwrNfO+vr7/Pn5/vv6+/v5+vf1sb697fDx9fb4+Pn5/fz7//v6//v6/vr6zLmyp4+c1cvP7Ozt0ODRmsGiibSw4+71/Pn49/T02Nzi19rdrK+r2NnX4uPj8O/u/Pv6//v6//v6/vv60s66tbSvs7W3yM3Pra+tmKCilZ6m2ubt/Pn5/fz87O3t0Mi81bN72bZ+xqmI162Y7ubk/v39//7+/v394dTFsLrVmLfSmcrTlJKlioabk3mP6eXl+/v8////+fn5476F47Fj4qhP3KdZ2LSH9vPx//////////7+3ujgv77Slr7Anretr5uRrKmxpbK5+vj5+/z9////6unl4uDb6+nj7evk5+Xd5eTc7u3p9PPw/Pz7/v7+////+ff38+3q2d7J5ebW9/Xw+Pn5/v7+/P39/v7+g31nb2hPb2tWamdUkJaGgId1fXBMhX9i5ujh+vv6////+vX22KSwc51ynruc+vv6/////////////v7+mI5sf3JKgHlhc2tOlYxnrK2Uc3dWq6yXrLms5uvn/v7++Pn2fZhzTHZHdpRtt8Wt/v79/////////v7+qqCDenRKrqyUr6qRdW5KaXFTc4Zrh5F4gIhr5+nk/v7+/fv4wplzb2Q4cWU5qoRj/fn2/////////v7+lIlpeHtblZR7jI19X2JPeHllqJZoo5Jjh4Vv6+rn/v7+/v384ad+ynI8vmY2zo5s/fv6/////////v7+xcG2gXxrfnxlc3delJSCnJiCsaOAzcKodnBd7+/t/v7+//7+89vH1IFJxG4816qP6uTg/f38/////v7+7+7s6ejk4N7axMO52NfRvbyx2tnT8/Pu6+vn+/v6/////v78+/Xv5L6f2KyP7+Pb+/r5///+/f3+////5+bm1NPTubq6srW2s7a4tLe5vb/B9vf3/v7+/////////////v79/fv5+/n38/Lv+fj3///+/P39////2tDM3LKemoBxY1dRMzY6IyszLDU96err/////////////////Pz79PPy6+bj5OHf9/b2/////P39////17uw4qSDy3xfs2pRrn1nW1FOKjA25+jp////////////////+fj449/ezru01sjE+/r5/////P39////sZaQz4lvzXxgvW1TsWpPuH5mgWJY7u7u////////////////////+fb2xZuQy5556OTh/////P39////eHp7b0s+q11GtWROqVpFqV5FxKWc9/X1//////7+/v7+9PT0+vr59fHxsnVwpmRd9fLw/////P39//z8dXd6FBcaKR8fXDsyk04+eU5Dn5GQ6ebn//z8/Pv6+fj48fHw3NvbzsvKsnBtwlpT+fb1//z8/Pr7//v6trW0gYKDfn+BgIGDgYKEi4uNrqen8+/u//v6/vv6/vz8/vz8/vv78/Dw3s3M4snI/fn4/vv6/Pn5","detail":"9/j319rb6ebl7evj+Pj2/v/+///+/////////Pr69dnj56i96Onu1+3p3vDs8vj7/f78/v/+/v///v7++/z74eLpknhzmYtbtber6uvj/v78/v7+//7/9uvp4oGk4ICsibijN6FMPqhWaLyIodi09fr5/P79/v7+9PHu1LSwcGZXkl5olG5+v7yn/Pv8+/v7/f3++vv97tbl9e/0UKphB4IXEpEkF50TLZ89r9ng+/77/v793dfTkF9peVKCm0Z9qVmOo3p1rYm9sK/sv8Pyu8Lw2OH0+fv52+vgsrqnm5SLZ6WTCnpbRqmQ2u35/f393c/Kn1labmZzkU+JpWOOjXZsumKN6dns5+v3uNbxttrx3O7ytN2vpsONrpF6h8e+UZqqj8zfrNb38vn73sbHnGpYmE2FoFqKmWl8f5Vrw5Gq+fP3+/3+5vb74/j6p9S7UK1IU69EN5I3Opw0RKFrkMzbodX43e753cW4h35kk3uHnpOdxcLC5ufk9vb3/f39/v7+/f7+/v7++Pv69ffy7e/o1NrVkLi1gJ6KiKunoc3txOH4zMato6OarbGs9fXz+vz8/Pv74ePftbmynaCe0tLR39/bwcS/2dza9/n47Pf4i9XvlcbvnKWzoJy0tdjyubWStreytLWw3d7cvcC6m6CXmp+Wk5iTgYWD3N3ao6Wfq62lpKecmZ+TorKtfLnEh7jRnau0raSor8zmubSKyci9lpiPoqWgmp2UlZiToaOfgYaHnKCe7u7unZuWnZuUoKOakJSLsLKtrrexjZeQqailoJejrtDs0s+rnZl0rKmTv7yynZuUnZ6aqqympK2209rX+Pv6yby0t7izlKagj5SUkJSUnZqeopWblJOZkL/PtNz1+fn03tzLzMq2ycm5r5GF39TM1d7vganV8/f1+fv55MrMwLG3lcXQhHp4aZCii7jUn4+il5alor3cvuH2//7+/f37+v369Pf0gHuwOlPBRHvF3Ojw+fz20u3zhtXllmV0shodqExLc6OyTnGNan2MtH+Dpb3T1uXv+fDu3sGS1tfYgJjRNVvEL2nEtbq+1saz0L+qo62girLPeM/knENIrUhHoW58VXiSJ0pce111c21t0bCD8q2p2bLDtb7M5evvQGPHk7Pb4+nok9HVg8LDesTKd8bfedDpnU5dpXB8mJGxa4elLkRXw2GMilNy6sfL2rmHgbV2wcSv293rIje00d/upOPuaNTpYtLmY9LpadDsgMnusi9GqHeckL3nb5m5LTs8nXiV06bF+PDwrMa3FndFerp8dH7KNE7DtNzra9TmadblbdPqddDsf8ryj8TxuB86rXifoa/phpG6UV9iiai47vb0/f39+Pv75fLs6fXkmXSSiX+ldM3gatXob9XmcsvpgcPwh73vlMLyo0FNpX+VlrfxiqrSYYOIlaCa/Pr7/v7+/f7+/f76+/n42LKpwr68dLzAgKqZlIthonk9q3YttHwsu4c4pXIunYRbn7GxlL7YVXN7oa+y2NzY/v7+/////////Pv79vLw0MSyp4dbsoBGuXw+vYA5voI3w4g6ypE8xJM9ypQ+zJ1MxKhqn66z7fHx9PX1/v7+"},
  "pic5.jpg":{"sha":"379e73c34972b89d5087db05eb8798e7f9e3f93ece6a19e1799361bb656f8340","full":"//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//z8//z8//z8//z8//z8+/n47Orl/vv7//v7/vv7mdDtfsXqk8/tpdfwpNbvhcjrdMHo0ej0//v7//v7/////Pz86Oztws3PoLO1fpSGho9X7e3s//v7/vv7g8bostfppq2xpaiqpamso7vHVbDfxeLy//v7//v75ujndoh6XG9hX2hcWmRXaoWB6ezo+Pj3//v7/vv7hcXnd6K3m5CFkoFzmop8hJCTXq/ZyuTy//v79vPykp6MfZZsc4ljf5Zsdo1kboZgeIttytPP//v7//7+2eTqycbEwbmyysG7xr64v7q1zdrg7fL1//399/b1sMWhgZpzepJoeI5ngZ1shKBuX3dX2+Lf//7+////+Pf26+jk8O7r9vPx9PHw7uzp9fLw/Pv7////////5unku8O6nKiZj5mPkJmQoayjws3K/P39/////////////fz8+vb29+7u9+/v+/f3/v39////////////+/r6+fj4/Pv7/f39/v7+/////////////////////fz86NfXsnBwpFZWpFdXuH598+rq/v7+////////39jYm3+B8+/w/v7++/r6+ff3/f39////////////7t/feT8/fEREYC4ucTk6dD8/llJS+fPz/////f39wcTErqGk8e/v8O/v1MHAk2pp8/Tz/v7+////////5s7OpFBQoktLoEZGoUhIoUdIpU9P8ufn////7u7uzNjYra+vqKCiy8XGv8G7kaGOqL68/f39////////9Orqq1xcwIaGzJubyZeXr2RkrmJi+/f3/////v7+srq7usvLlZqagGxrf5qKl8iul6Oh9fX1/////////v7+8eTkuXd3q1tap1RUu3t79evr//7+/////v7+u8DAv83NoKmpsMPDr7i2gpCMxtDQ/v7+/////////////vz8+vb29ezs9evr+vb2/v39/////////v7+19fXn6ChxsjI0tTU0dLS9vf3+/z8////////////////+Pz96/b60+z2y+n05vT69vv9/////////////Pz8+vr6+/v7+/v7/Pz8////////////////////2u73d8LjMKjXFp7SNaXTTq7XhsTh7fX5/v7+6vHx7fHx9PX1vLybubmBsbObusDS2Nrh+Pj5/////v7+ZLvdParRGp7PCpjPIJrLZqjCfLHGvtfh+fn5TYF9S4B7sbi6dWlOh21NinB8Z3Sofo/K0dTc////////stXjnMrjo8bJVrDXXai/vLmmwrWb4Ofm/Pz8o6iewMyig4qCp3BoilxvjG2GoqWutLe98PHz////////+Pv9yeLwrs7YrtLntsLAtKOGs6qY7ezn/v7+6+rot7ed0dGmsrex5ebm9fT1/f39//////////////v7//z8//z8+fj67vP47PH37vL39vf6//v7//v7//z89/T07uvr/Pn5//v8//z8//z8//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7//v7","detail":"////+vr6lYODf0lFVkBAqpue8/Ly////////////////////////////////////////////////////////3dvbk2dkc0Q/g11jwJKc6eLj////////////////////////////////////////////////////////3dzchmlpw5ads4aOiG9y5uPj////////////////////////////////////////////////////////5+joemxvk3F336SxwKit8vDx/////////////////////////f39y8jIt6qp19PT/Pz8/////////f39ubq6iY2OcmVpXUtPy8fI////////////////////////////wLOyhAoCZwoKUkZG4N/g////////0NHRqbS03fDw8vn5q6yt5OTk/////////v7+wcHCxcbG////8/PzjV5ecwcBXwsLUT8/1NTU/f39+fn5eXt67Pv7xPPz7Pj52NjYuLi4/Pz8/////Pz8mZGSioOE/////v7+hFhYfQEAbAEBVy4u2NfXc3p6q7GweHl69/398vn5r76/wMHBsLCw1dXVzMzM4uHhi35+4uDg/////v7+08jIWCkpXjoxZGRacXp4pdjYtMTEa3N00/Pz/f//9fb2oaGinJ2d2trae3FzTT5BiH+B9fX1////+fn5i5KPmcqxsfXQsfPPcJSKzfX1s8TDa21tx9XV7fHx4eLibW5tVlZWpKWlUERHwpOdsqGl9vb2/v7+sLKxe5qLs/LQpeLAvf3bgquY0+npvr+/srW1maysu8PD9/f3xsjH1trb0urqYGFhYVZXko2Oe2Rj4N/flqefquHFiLOes/DPs/TRiLGduLm5mZmZ3Nzcp62t0NbWiIiIjZWVepOThpCQTkpKuLO0gldXdAEBXUE/X3RpVXBiZYN1svTQkcqqj7ymVlhYbXFz2trbqa6u4vn57/Hy1fb2odzcU19faWpqcHFwQjY2OggIcIp6te/Sd52KiLSfr/LNbZeAX3dsxcjInaip1tbXqa6uxvPz6vv72PT1sOzscH5+/f399fj5o6OkWVlZT1xWXHlqj7ymreTJpdu/UmpfrbKw3/LznKqq0tPTrK+v1ff34ff4x9zdvPLyaYCB1dXW7fn57Pz8oqOj5ubmgYKCLzQxQlZMQldOKjg3x+HhqtPTuLm5z8/PrrCw6fv71u3ttsTF0Pb2dI6Pz9DQo7Gy0/z84PLy09PS/Pz829zbnaaiYnptaYqIncnJhY6P+Pj4ycrKsLGx+f7+z+HirLS03fj4lKusu7y8oKqpnszLsObms8nJ2uTk/f//////wcLCYmtrn6Oj/f7+////xMTEsrKz////zNPTnqGh6/v7wc7OMzQ0a2xrY3RzmcnJS2JiirCx0vf3qaqqlpeX6urq////////////ysnJmZmZ29vbuLm5kpOT+f3+6OvreXl5y8vLWltbOT8/IiMjNDo6UFZVra2s/v7+/////////////////Pz85eXlxsbGcHFxTU5Ofn5+g4ODjYyN////+/v76urq4ODg5eXm9/f3////////////////////////"}
};
const typeOf=(node,key)=>Array.from(node?.attributes||[]).find(a=>a.localName===key&&a.prefix)?.value;
export const imagePath=(o,parts)=>parts.get(typeOf(one(o.el,'blip'),'embed'));
export const moviePath=(o,parts)=>parts.get(typeOf(one(o.el,'videoFile'),'link'))||parts.get(typeOf(one(o.el,'media'),'embed'));
const dims=(data)=>{
  const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
  if(data[0]===137&&data[1]===80&&data[2]===78&&data[3]===71)
    return [view.getUint32(16),view.getUint32(20),'image/png'];
  if(data[0]===71&&data[1]===73&&data[2]===70)
    return [view.getUint16(6,true),view.getUint16(8,true),'image/gif'];
  if(data[0]===255&&data[1]===216){
    for(let p=2;p+9<data.length&&data[p]===255;){
      let mark=data[++p];p++;
      if(mark===255){p--;continue}
      if(mark===218||mark===217)break;
      if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(mark))
        return [view.getUint16(p+5),view.getUint16(p+3),'image/jpeg'];
      const size=view.getUint16(p);if(size<2)break;
      p+=size;
    }
  }
  if(data[0]===66&&data[1]===77&&view.getUint32(14,true)>=40)
    return [view.getInt32(18,true),Math.abs(view.getInt32(22,true)),'image/bmp'];
  return [0,0,''];
};
const hash=async bytes=>crypto.subtle?Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join(''):'';
function surface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
  return ctx;
}
async function decode(bytes){
  const [w,h,type]=dims(bytes);
  if(w<=0||h<=0||w*h>12000000||Math.max(w,h)>9000||!type)return null;
  const bitmap=await createImageBitmap(new Blob([bytes],{type}));
  try{
    const scale=Math.min(1,512/Math.max(bitmap.width,bitmap.height));
    const out=surface(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)));
    out.drawImage(bitmap,0,0,out.canvas.width,out.canvas.height);
    return out.canvas;
  }finally{bitmap.close()}
}
const whole=[0,0,0,0];
function region(canvas,edges){
  const [l,t,r,b]=edges.map(n=>n/100000);
  return [l*canvas.width,t*canvas.height,(1-l-r)*canvas.width,(1-t-b)*canvas.height];
}
// Trim surrounding white paper, not interior white space. Compare the visible
// illustration even if PowerPoint discarded the cropped-away source pixels.
function thumbnail(canvas,edges=whole,trim=false){
  const [x,y,w,h]=region(canvas,edges);
  if(!(w>0&&h>0&&w<canvas.width*4&&h<canvas.height*4))return '';
  const size=144,ctx=surface(size,size);
  ctx.drawImage(canvas,x,y,w,h,0,0,size,size);
  let box=[0,0,size,size];
  if(trim){
    const pixels=ctx.getImageData(0,0,size,size).data;
    let left=size,top=size,right=-1,bottom=-1;
    const histX=new Uint16Array(size),histY=new Uint16Array(size);
    for(let i=0;i<size*size;i++){
      const p=i*4;
      if(Math.min(pixels[p],pixels[p+1],pixels[p+2])<205){
        histX[i%size]++;histY[Math.floor(i/size)]++;
      }
    }
    for(let i=0;i<size;i++){
      if(histX[i]>2){left=Math.min(left,i);right=i}
      if(histY[i]>2){top=Math.min(top,i);bottom=i}
    }
    if(right-left<8||bottom-top<8)return '';
    box=[left,top,right+1-left,bottom+1-top];
  }
  const c=surface(20,20);c.drawImage(ctx.canvas,...box,0,0,20,20);
  const rgb=c.getImageData(0,0,20,20).data;
  return btoa(String.fromCharCode(...rgb.filter((_,i)=>i%4!==3)));
}
export async function sample(bytes,edges){
  const canvas=await decode(bytes);
  return {sha:await hash(bytes),full:thumbnail(canvas),detail:edges?thumbnail(canvas,edges,true):undefined};
}
function distance(a,b){
  if(!a||!b)return Infinity;
  const x=atob(a),y=atob(b);
  let sum=0;
  for(let i=0;i<x.length;i++)sum+=(x.charCodeAt(i)-y.charCodeAt(i))**2;
  return Math.sqrt(sum/x.length);
}
export function mediaReader(z){
  const cache=new Map();
  async function load(path){
    if(cache.has(path))return cache.get(path);
    if(cache.size>=16)return null;
    const promise=(async()=>{
      const bytes=await z.bytes(path);
      if(!bytes)return null;
      const sha=await hash(bytes),canvas=await decode(bytes);
      if(!canvas)return null;
      return {sha,canvas,full:thumbnail(canvas)};
    })().catch(()=>null);
    cache.set(path,promise);return promise;
  }
  // null means unreadable. Missing or external-only media cannot earn embedded-file credit.
  return async (path,key,edges,reference)=>{
    if(!path||!z.has(path))return {score:0,issue:'그림이 파일에 포함되지 않았어요.'};
    const pic=await load(path);
    if(!pic)return {score:null,issue:'그림 형식을 읽지 못했어요. 예시와 비교해 주세요.'};
    const expected=samples[key];
    const same=pic.sha===expected.sha||distance(pic.full,expected.full)<14;
    const mismatch={score:0,issue:'지정한 그림과 달라요.'};
    if(!edges)return same?{score:1}:mismatch;
    const sliced=edges.some(n=>n!==0);
    if(!edges.every(n=>Number.isFinite(n)&&Math.abs(n)<200000)||edges[0]+edges[2]>=100000||edges[1]+edges[3]>=100000)
      return {score:0,issue:'자르기 영역을 확인하세요.'};
    const detail=distance(thumbnail(pic.canvas,edges,true),expected.detail);
    if(!same){
      // A tightly pre-cropped picture can retain visual credit without proof of the required editing step.
      if(detail>19)return mismatch;
      return sliced?{score:1}:{score:.75,issue:'그림은 맞지만 원본의 자르기 설정을 확인하지 못했어요.'};
    }
    if(!sliced)return {score:0,issue:'원본 전체가 보여요. 자르기 기능을 사용하세요.'};
    const [l,t,r,b]=edges,[L,T,R,B]=reference;
    const area=e=>(100000-e[0]-e[2])*(100000-e[1]-e[3]);
    const overlap=Math.max(0,100000-Math.max(l,L)-Math.max(r,R))*Math.max(0,100000-Math.max(t,T)-Math.max(b,B));
    const alignment=overlap/Math.sqrt(area(edges)*area(reference));
    // Score the common region and trimmed visual content separately. A narrow
    // change in white margin has little effect, and a disjoint crop earns zero.
    const clamp=n=>Math.max(0,Math.min(1,n));
    const content=clamp((65-detail)/48),frame=clamp((alignment-.2)/.65);
    const value=frame*(.40+.60*content);
    const score=Math.round(value*8)/8;
    const issue=alignment<.45?'다른 부분이 잘렸어요.':area(edges)>area(reference)*1.18?'주변 그림과 여백을 더 잘라 보세요.':'그림의 일부가 잘렸거나 여백이 달라요.';
    return {score,issue:score===1?'':issue};
  };
}
