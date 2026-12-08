'use client';

import React from 'react';
import { PieceRenderObject } from 'react-chessboard';

/**
 * Clean Tournament Neo 2D Chess Pieces for Live Game Room UI.
 * Pawn, Knight, Bishop, Rook, and Queen geometry adapted from Kadagaden/chess-pieces
 * (chess_kaneo, licensed under CC BY 4.0: https://creativecommons.org/licenses/by/4.0/)
 * into parameterized White/Black React SVG components with unified palette,
 * cleaned finial/pearl strokes, and matching custom Neo King silhouette.
 * (Landing showcase and 3D capture/checkmate scenes preserve sculpted spiral pieces.)
 */

export interface NeoPieceProps {
  color: 'w' | 'b';
  svgStyle?: React.CSSProperties;
}

interface NeoPalette {
  fill: string;
  shade: string;
  stroke: string;
  crossFill: string;
}

const getNeoPalette = (color: 'w' | 'b'): NeoPalette =>
  color === 'w'
    ? {
        fill: '#f9f9f9',
        shade: '#e6e6e6',
        stroke: '#333333',
        crossFill: '#333333',
      }
    : {
        fill: '#575452',
        shade: '#464342',
        stroke: '#1c1b1a',
        crossFill: '#b3b3b3',
      };

const NeoPieceFrame = ({
  svgStyle,
  scaled50 = false,
  children,
}: {
  svgStyle?: React.CSSProperties;
  scaled50?: boolean;
  children: React.ReactNode;
}) => (
  <svg
    viewBox="0 0 100 100"
    style={{
      filter: 'drop-shadow(0 1.4px 1.5px rgba(15, 23, 42, 0.16))',
      ...svgStyle,
    }}
    className="select-none"
    clipRule="evenodd"
    fillRule="evenodd"
    shapeRendering="geometricPrecision"
  >
    {scaled50 ? <g transform="scale(2)">{children}</g> : children}
  </svg>
);

// 1. KING — Tall Royal Cross, Rounded Twin Lobes, Right-Bevel Shade & Aligned Plinth
export const NeoKing = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle}>
      <path
        d="M 46.7 8.4 H 53.3 V 13.9 H 59.3 V 20.1 H 53.3 V 28.0 H 46.7 V 20.1 H 40.7 V 13.9 H 46.7 Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="2.65"
        strokeLinejoin="round"
      />
      <path
        d="M 38.6 42.0 C 38.6 28.6, 43.4 24.4, 50.0 24.4 C 56.6 24.4, 61.4 28.6, 61.4 42.0 Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="2.65"
        strokeLinejoin="round"
      />
      <path
        d="M 52.8 25.5 C 57.0 27.0, 59.8 31.2, 59.9 40.2 H 54.0 C 54.6 33.2, 54.0 28.2, 52.8 25.5 Z"
        fill={p.shade}
      />
      <path
        d="M 21.8 75.0 C 13.5 59.5, 13.2 38.0, 25.8 33.4 C 35.8 29.8, 45.0 34.8, 50.0 42.2 C 55.0 34.8, 64.2 29.8, 74.2 33.4 C 86.8 38.0, 86.5 59.5, 78.2 75.0 Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="2.65"
        strokeLinejoin="round"
      />
      <path
        d="M 69.2 33.4 C 72.0 33.0, 74.2 33.6, 76.0 34.9 C 85.0 40.8, 83.8 59.2, 76.2 73.6 H 68.0 C 74.8 60.2, 76.4 42.2, 69.2 33.4 Z"
        fill={p.shade}
      />
      <path d="M 50.0 42.6 V 71.2" stroke={p.stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path
        d="M 22.8 74.8 C 38.0 72.2, 62.0 72.2, 77.2 74.8 C 79.8 75.4, 81.07 77.3, 81.07 79.8 V 89.0 H 18.93 V 79.8 C 18.93 77.3, 20.2 75.4, 22.8 74.8 Z"
        fill={p.fill}
        stroke={p.stroke}
        strokeWidth="2.65"
        strokeLinejoin="round"
      />
      <path
        d="M 71.2 74.8 C 74.2 75.2, 76.4 75.8, 77.5 76.4 C 78.9 77.2, 79.6 78.4, 79.6 80.2 V 87.6 H 72.2 V 79.8 C 72.2 77.8, 71.9 76.2, 71.2 74.8 Z"
        fill={p.shade}
      />
    </NeoPieceFrame>
  );
};

// 2. QUEEN — Balanced 4-Point Splayed Neo Crown, Uniform Pearl Strokes & Shading
export const NeoQueen = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle} scaled50>
      <g transform="translate(289.1865 -189.73627)">
        <g fill={p.fill} stroke={p.stroke}>
          <g transform="translate(-146.67752 -1.368312)">
            <path
              d="m-128.5875 228.34061-7.06631-18.12395 10.90277 10.38489-.98085-20.83593 9.05064 20.83593 8.97589-20.83593s-1.56756 20.37292-1.56756 20.90208c0 .52917 10.951993-10.45104 10.951993-10.45104l-6.344483 18.12395z"
              fillRule="evenodd"
              strokeWidth="1.2"
            />
            <path
              d="m-129.19335 228.24829c-1.45756 0-2.63098.89164-2.63098 1.99918.002 1.98724-.00031 4.0829 0 5.89995h31.07216c-.00013-1.93539-.00088-4.05548 0-5.89995 0-1.10754-1.17343-1.99918-2.63099-1.99918z"
              strokeLinecap="square"
              strokeWidth="1.315365"
            />
          </g>
          <path
            d="m-269.66469 199.34715a2.8415058 2.8415058 0 0 1 -2.83965 2.84151 2.8415058 2.8415058 0 0 1 -2.84336-2.83779 2.8415058 2.8415058 0 0 1 2.83593-2.84522 2.8415058 2.8415058 0 0 1 2.84707 2.83406"
            strokeLinecap="square"
            strokeWidth="1.12"
          />
          <path
            d="m-279.46959 209.16577a2.8415058 2.8415058 0 0 1 -2.83965 2.84151 2.8415058 2.8415058 0 0 1 -2.84336-2.83779 2.8415058 2.8415058 0 0 1 2.83592-2.84522 2.8415058 2.8415058 0 0 1 2.84708 2.83406"
            strokeLinecap="square"
            strokeWidth="1.12"
          />
          <path
            d="m-243.2217 209.16577a2.8415058 2.8415058 0 0 1 -2.83964 2.84151 2.8415058 2.8415058 0 0 1 -2.84337-2.83779 2.8415058 2.8415058 0 0 1 2.83593-2.84522 2.8415058 2.8415058 0 0 1 2.84707 2.83406"
            strokeLinecap="square"
            strokeWidth="1.12"
          />
        </g>
        <path
          d="m-244.56453 207.3744-2.29231 4.00466c3.09951.93068 3.99776-2.9463 2.29231-4.00466z"
          fill={p.shade}
          fillRule="evenodd"
        />
        <path
          d="m-247.36061 212.25065-8.07806 13.96061 3.73239.0265 4.82936-13.84231z"
          fill={p.shade}
          fillRule="evenodd"
        />
        <path
          d="m-251.69328 199.34715a2.8415058 2.8415058 0 0 1 -2.83965 2.84151 2.8415058 2.8415058 0 0 1 -2.84336-2.83779 2.8415058 2.8415058 0 0 1 2.83592-2.84522 2.8415058 2.8415058 0 0 1 2.84708 2.83406"
          fill={p.fill}
          stroke={p.stroke}
          strokeLinecap="square"
          strokeWidth="1.12"
        />
        <path
          d="m-253.04292 197.55951-2.29231 4.00466c3.09951.93068 3.99776-2.9463 2.29231-4.00466z"
          fill={p.shade}
          fillRule="evenodd"
        />
        <path
          d="m-271.02374 197.55951c.24922 2.16705-.76975 3.24205-2.09387 4.05427 3.09951.93068 3.79932-2.99591 2.09387-4.05427z"
          fill={p.shade}
          fillRule="evenodd"
        />
        <path
          d="m-280.88157 207.34464c1.0308 2.99205-.47853 3.54945-2.09387 4.05427 3.09951.93068 3.79932-2.99591 2.09387-4.05427z"
          fill={p.shade}
          fillRule="evenodd"
        />
      </g>
    </NeoPieceFrame>
  );
};

// 3. ROOK — Sturdy Battlements, Tapered Column, Right Shade & Matched Plinth
export const NeoRook = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle} scaled50>
      <g transform="translate(439.52826 -189.82406)">
        <g fill={p.fill} stroke={p.stroke} transform="translate(1.661328 -1.259748)">
          <g fillRule="evenodd" strokeWidth="1.5" transform="matrix(.92207613 0 0 .92207613 -169.49641 16.041654)">
            <path d="m-276.96394 210.6118 1.53269 2.31683v10.64948l-4.89846 6.25647 25.83563.35812-4.79759-6.61459v-10.64948l1.92154-2.31683z" />
            <path d="m-273.71515 210.66764h-5.18962l-2.7016-10.41156h5.89519l2.03805 6.88303h3.74842l-.33076-6.88303h6.22025l-.32329 6.88303h3.48383l2.36086-6.75074 6.05611-.13229-2.89437 10.54462-5.67745-.13306z" />
          </g>
          <path
            d="m-429.09469 228.22752c-1.45756 0-2.63098.89164-2.63098 1.99918.002 1.98724-.00031 4.0829 0 5.89995h31.07216c-.00011-2.17531 0-3.85269 0-5.89995 0-1.10754-1.17343-1.99918-2.63099-1.99918z"
            strokeLinecap="square"
            strokeWidth="1.315365"
          />
        </g>
        <g fill={p.shade} fillRule="evenodd">
          <path d="m-401.57512 200.18963-6.05072 8.18146 3.81356.0249z" />
          <path d="m-408.33271 209.73483-5.62434 16.47549 10.21972.0701-3.83532-5.42557.18709-10.21972.71325-.88867z" />
        </g>
      </g>
    </NeoPieceFrame>
  );
};

// 4. BISHOP — Sculpted Mitre, Crisp Cross, Arched Collar & Finial Orb
export const NeoBishop = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle} scaled50>
      <g transform="translate(389.57381 -191.41846)">
        <path
          d="m-1380.1725 765.42337c-11.2114 16.16979-22.3378 32.40541-33.5165 48.60047-.3327 2.00947 1.9328 3.48991 2.6526 5.2747 3.2926 4.96599 6.3158 10.19335 9.7766 14.99616 1.8373.49098 3.7135-1.2901 5.5706-1.72972 8.3859-3.39133 17.9936-4.50763 26.8242-2.45722 4.2882.78488 8.322 2.59008 12.2154 4.38832 1.914-.59311 2.4592-3.37681 3.7958-4.84795 3.2674-5.29687 6.9133-10.40082 9.7422-15.94745-.5495-2.45084-2.7819-4.33603-3.9935-6.55313-9.499-13.82371-19.0677-27.59901-28.6093-41.39341-1.2095-.75525-3.122-.6857-4.4581-.33077z"
          fill={p.fill}
          stroke={p.stroke}
          strokeLinecap="square"
          strokeWidth="1.603518"
          transform="scale(.26458333)"
        />
        <path
          d="m-1379.835 848.96043c-7.2107-.0415-14.3683 1.91641-20.727 5.26015-1.0875.72671-.1231 1.95015.4968 2.62094 4.3308 5.51802 9.3743 11.01218 16.1361 13.45641 2.811 1.00274 5.8835 1.30809 8.7915.53897 6.565-1.59402 11.6081-6.56805 15.7578-11.63636 1.0536-1.45484 2.4025-2.77204 3.1584-4.39315-.068-1.34787-1.8408-1.38682-2.8147-1.90685-6.6489-2.46747-13.6717-4.09418-20.7989-3.94011z"
          fill={p.fill}
          transform="scale(.26458333)"
        />
        <path
          d="m-362.50768 225.11117-2.59586 5.12156c2.78285.12676 4.61595-1.86956 6.10377-4.2095-1.158-.33791-2.23866-.90787-3.50791-.91206z"
          fill={p.shade}
          fillRule="evenodd"
        />
        <g transform="translate(-.529167 -1.058333)">
          <path
            d="m-1378.6367 739.87109c-7.17 0-13.0469 5.86318-13.0469 13.03321.0001 5.00542 2.8686 9.3673 7.0371 11.54882l-34.5664 50.0293 14.0234 21.84766c-.528.31232-1.0596.60785-1.5839.93554l-1.2266.75196.3809 18.49414 2.1132-.0449c8.8395 12.62006 17.9056 19.14492 27.3184 18.94726 9.6743-.20308 18.4631-7.42805 26.5957-19.78711l2.7949-.11718-.6875-15.98829-.092-1.5039-1.0293-.69922c-.4875-.333-.9738-.64752-1.4609-.96094l14.6152-22.85156-34.3105-49.55664c3.687-2.30836 6.1581-6.39658 6.1582-11.04492 0-7.17003-5.8632-13.03321-13.0332-13.03321zm0 5.06641c4.4324 0 7.9687 3.53441 7.9687 7.9668 0 4.43238-3.5363 7.96875-7.9687 7.96875s-7.9805-3.53637-7.9805-7.96875c0-4.43239 3.5481-7.9668 7.9805-7.9668zm2.5117 20.75-.4004.27734 32.9922 47.64649-12.9043 20.18555c-7.8296-4.13237-15.5768-5.83081-23.1367-5.58008v-.002c-7.2652.24086-14.3532 2.28508-21.1718 5.67383l-12.3887-19.30078 33.6523-48.69336c.2804.0182.5591.043.8438.043.859 0 1.698-.0895 2.5117-.25zm-1.7285 67.53516c7.5263.0756 15.2599 2.45447 23.3574 7.75l.4043 9.40039c-8.3657-3.50664-16.7458-5.48863-25.0195-5.52344-7.9902-.0344-15.8806 1.75125-23.5606 5.71875l-.1972-9.62305c8.2231-4.93618 16.4858-7.80837 25.0156-7.72265zm-1.1856 16.58203c7.1661.0449 14.4811 1.76682 21.9961 4.82812-7.2885 10.4902-14.4623 15.57421-21.25 15.7168-6.6781.14024-14.0699-4.44074-22.0234-15.31055 6.9872-3.63307 14.0583-5.27959 21.2773-5.23437z"
            fill={p.stroke}
            clipRule="nonzero"
            fillRule="nonzero"
            transform="matrix(.26458333587 0 0 .26458333587 .52917102641 1.05833279404)"
          />
          <path
            d="m-168.83594 209.69336v.68945 2.81055h-4.12109v1.70898h4.12109v6.01954h1.80274v-6.01954h4.1875v-1.70898h-4.1875v-3.5z"
            fill={p.crossFill}
            clipRule="nonzero"
            fillRule="nonzero"
            transform="matrix(.7900311373 0 0 .7900311373 -231.38824078334 43.53835306147)"
          />
          <path
            d="m-375.75413 230.41326c-1.32253 0-2.38723.80903-2.38723 1.81396.004 1.79401-.00042 3.73591 0 5.35334h28.19343c-.0001-1.97368 0-3.49579 0-5.35334 0-1.00493-1.06472-1.81396-2.38724-1.81396z"
            fill={p.fill}
            stroke={p.stroke}
            strokeLinecap="square"
            strokeWidth="1.193501"
          />
        </g>
        <path
          d="m-1379.1167 832.48044c-8.5686.19119-16.8309 3.45411-24.0457 7.83484-.7694 2.60468-.2116 5.66414-.4792 8.43896-.8065 2.54104 1.7333 2.99571 3.3134 1.54437 10.986-5.22874 23.9019-5.5678 35.6165-2.69311 3.5889.79293 6.905 2.43526 10.4666 3.2238 1.7989-.84544.4916-3.32502.7743-4.86479-.488-2.20385.8191-5.65693-2.0055-6.54495-7.0941-4.35389-15.232-7.21896-23.6404-6.93912z"
          fill={p.fill}
          stroke={p.stroke}
          strokeLinecap="square"
          strokeWidth="1.603518"
          transform="scale(.26458333)"
        />
        <path
          d="m-1378.8812 744.38764c-6.0289-.0385-10.3182 7.46035-7.1056 12.5981 1.9115 3.56033 6.4345 5.65362 10.2344 3.7931 3.5059-1.26935 6.0548-4.8712 5.3813-8.66275.1226-4.28153-4.4467-7.84941-8.5101-7.72845z"
          fill={p.fill}
          transform="scale(.26458333)"
        />
        <g fill={p.shade} fillRule="evenodd">
          <path d="m-364.1945 202.66289 7.17176 12.62848-3.29936 4.64513 1.45095.69624 3.43575-5.42924z" />
          <path d="m-360.91697 221.19011-1.09917 2.68567 3.81992 1.12447.0166-2.51354c-.96509-.45975-1.99188-.95417-2.73735-1.2966z" />
        </g>
      </g>
    </NeoPieceFrame>
  );
};

// 5. KNIGHT — Expressive Horse Silhouette, Sculpted Muzzle, Shaded Mane & Plinth
export const NeoKnight = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle} scaled50>
      <g transform="matrix(.96824974 0 0 .96824974 330.00834 -183.36535)">
        <g transform="translate(.748355 -.374177)">
          <g transform="matrix(1.084117 0 0 1.084117 27.965887 -17.438385)">
            <path
              d="m-327.43212 207.28694-4.3739 4.42164c.0915 2.78308.24097 3.56955 1.5674 5.27488 4.1359-2.68691 1.20222 2.64429 4.67029-.077.20054-2.24145 3.17306-2.68139 5.12089-3.63471 7.94975 2.3048.66824 2.52746-3.24438 8.93733-1.12218 1.76912-1.05026 3.88601-1.29949 5.91276l19.55756-.13002v-1.23454l-.71474-1.49442c-1.2489-3.63277.32554-8.49484.15828-14.92228-1.80786-6.26199-4.28669-9.71933-10.41992-9.40673.17372-1.85927-.0103-7.37521-4.35439-1.2228-.6845 4.78941-5.91326.91212-6.66762 7.57584z"
              fill={p.fill}
              stroke={p.stroke}
              strokeWidth="1.227104"
            />
            <path
              d="m-321.42982 206.20344c-.40342.63291-2.37309.32339-2.3825-.008-.0413-1.33683 2.88117-1.54992 2.90076-1.29477"
              fill={p.stroke}
            />
          </g>
          <path
            d="m-325.49479 229.18739c-1.32253 0-2.38723.80903-2.38723 1.81396.001 1.80313-.00028 3.70465 0 5.35334h28.19343c-.0001-1.97368 0-3.49579 0-5.35334 0-1.00493-1.06472-1.81396-2.38723-1.81396z"
            fill={p.fill}
            stroke={p.stroke}
            strokeLinecap="square"
            strokeWidth="1.193501"
          />
          <path
            d="m-329.26454 213.05813c.5563.10473 1.40256-1.13834 1.22498-1.3147-.71394-.71263-2.33937.78481-2.20915.92726"
            fill={p.stroke}
          />
          <path
            d="m-327.68389 216.9422c.40748-.6395.7247-1.31777 1.62551-1.74538"
            fill="none"
            stroke={p.stroke}
            strokeWidth="1.286158"
          />
        </g>
        <g fill={p.shade} fillRule="evenodd">
          <path d="m-314.92031 200.82395c12.84569 9.7014 8.31787 13.64505 2.77813 27.41745l9.07851.00005-.74413-1.88516c-.99535-3.76757.22946-10.75706.17104-15.87638-1.95249-8.16122-6.21829-10.61512-11.40048-9.72607z" />
          <path d="m-315.94599 196.42814c.42725 1.52104.7417 2.83382.91205 4.31473.46215-1.65516-.0641-5.26851-.91205-4.31473z" />
        </g>
      </g>
    </NeoPieceFrame>
  );
};

// 6. PAWN — Crisp Sphere, Collar Ridge, Bell Stem & Right-Bevel Plinth
export const NeoPawn = ({ color, svgStyle }: NeoPieceProps) => {
  const p = getNeoPalette(color);

  return (
    <NeoPieceFrame svgStyle={svgStyle} scaled50>
      <g transform="translate(188.21338 -191.95943)">
        <path
          d="m-321.47685 347.16187c-3.41142.007-6.17197 2.83988-6.16753 6.32882.004 2.3271.89135 4.46594 2.89751 5.56398l-3.86753 2.6056.14045 1.99822 4.16162-.0187c-.0332 3.63226-1.3183 7.51324-6.91371 10.77079-1.17765 1.05234-3.5325.8346-3.56355 1.86271v4.72289c0 .455.36635.82079.82134.82079h24.86702c.45503 0 .82133-.36579.82133-.82079v-4.72289c-.36493-.92636-2.41658-1.28367-3.56301-1.86271-5.60833-3.26511-6.88674-7.15651-6.91422-10.79602l4.50397-.0203.0159-2.05036-3.99591-2.53042c1.97515-1.10852 2.94606-3.22686 2.94905-5.53106v-.0165c-.009-3.48916-2.78056-6.31095-6.19218-6.30412z"
          fill={p.fill}
          stroke={p.stroke}
          strokeLinecap="square"
          strokeWidth="1.5"
          transform="translate(158.32136 -144.90702)"
        />
        <g fill={p.shade} fillRule="evenodd">
          <path d="m-160.12594 203.94818c1.92796 4.39887.78887 7.45592-1.24597 10.12107 4.44496-.29723 5.17126-8.18356 1.24597-10.12107z" />
          <path d="m-161.37296 214.06543c-1.04082 14.20906.3672 14.85429 10.67303 22.08399l-.0468-4.77076c-9.59143-3.89256-10.11962-8.50361-10.14956-13.37683l4.11595.14031.23386-1.12253z" />
        </g>
      </g>
    </NeoPieceFrame>
  );
};

/**
 * Custom Piece Render Object for Live Game Room Chessboard
 */
export const customNeoPieces: PieceRenderObject = {
  wP: (props) => <NeoPawn color="w" svgStyle={props?.svgStyle} />,
  wN: (props) => <NeoKnight color="w" svgStyle={props?.svgStyle} />,
  wB: (props) => <NeoBishop color="w" svgStyle={props?.svgStyle} />,
  wR: (props) => <NeoRook color="w" svgStyle={props?.svgStyle} />,
  wQ: (props) => <NeoQueen color="w" svgStyle={props?.svgStyle} />,
  wK: (props) => <NeoKing color="w" svgStyle={props?.svgStyle} />,
  bP: (props) => <NeoPawn color="b" svgStyle={props?.svgStyle} />,
  bN: (props) => <NeoKnight color="b" svgStyle={props?.svgStyle} />,
  bB: (props) => <NeoBishop color="b" svgStyle={props?.svgStyle} />,
  bR: (props) => <NeoRook color="b" svgStyle={props?.svgStyle} />,
  bQ: (props) => <NeoQueen color="b" svgStyle={props?.svgStyle} />,
  bK: (props) => <NeoKing color="b" svgStyle={props?.svgStyle} />,
};
